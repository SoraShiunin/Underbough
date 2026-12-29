// Each layer owns its CPU and GPU meshes. Only the player's layer and a
// bounded catch ramp are resident; meshes are disposed as they pass the camera.
// Adjacent cells share their boundary samples. Distant detail changes use
// complementary coverage and solid depth, well beyond the playable area.
const SCENERY_APPEAR=.48, BACKGROUND_APPEAR=.60, TRAIL_BITS=64;
// Low, rearward sunlight can project a tree well past the end of its cell.
// Keep four retired cells for light only, fading over the last two.
const REAR_CAST_CELLS=4;
class SpatialCourse {
  constructor(seed,images,canvas,initialBiome,graphics){
    this.device=new UDevice(canvas,images,initialBiome,graphics);
    this.worldCoarse=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
    this.bits=[];this.freeBits=[];this.effects={};this.sceneClock=0;this.visualTransition=false;
    for(const kind of ['leaf','leaf1','leaf2','leaf3','droplet','chip','dust']){
      this.effects[kind]=this.device.upload(uEffectsMesh(kind));
    }
    this.ball=this.stockBall=this.device.upload(uHeroMesh(!!this.device.renderPass,globalThis.UBall?.stock));
    this.sun=[-.68,.54,.49];
    this.reset(makeRoute(seed));
  }
  setBall(style){
    const previous=this.ball;
    this.ball=UBall.same(style,UBall.stock)?this.stockBall:
      this.device.upload(uHeroMesh(!!this.device.renderPass,style));
    if(previous!==this.stockBall)this.device.dispose(previous);
  }
  newLayer(route,offset=[0,0,0]){
    return {route,offset,cells:new Map(),details:new Map(),valley:new Map(),distant:new Map(),proxies:new Map(),groundShadows:new Map(),crowns:new Map(),basins:new Map(),basinMeshes:new Map(),last:null,
      detailFront:-Infinity,groundFront:-Infinity,farFront:-Infinity,valleyFront:-Infinity,
      rearCasters:new Map(),bioRev:route.biome?.rev??0,biomeCells:new Map(),biomeFar:new Map(),biomeVale:new Map(),biomeRepair:null};
  }
  releaseArch(layer){
    if(!layer.arch)return;
    for(const h of layer.arch.handles)this.device.dispose(h);
    layer.arch=null;
  }
  disposeLayer(layer){
    if(!layer)return;
    this.staging?.release(layer);
    this.releaseArch(layer);
    for(const i of layer.rearCasters.keys())this.releaseRearCaster(layer,i);
    if(layer.rain){this.device.dispose(layer.rain.handle);layer.rain=null}
    if(layer.landmarks)USites.dispose(layer,this.device);
    for(const group of [layer.cells,layer.details,layer.valley,layer.distant,layer.proxies,layer.groundShadows]){
      for(const handle of group.values())this.device.dispose(handle);
      group.clear();
    }
    layer.nextGround=null;
    layer.crowns.clear();this.discardBiomeRepair(layer);this.discardPrepared(layer);
    this.discardBackdrop(layer,'nextFar');this.discardBackdrop(layer,'nextValley');
    layer.biomeCells.clear();layer.biomeFar.clear();layer.biomeVale.clear();
    for(const entries of layer.basinMeshes.values())for(const h of entries)this.device.dispose(h);
    layer.basinMeshes.clear();layer.basins.clear();
  }
  uploadScenery(mesh){
    const handle=this.device.upload(mesh,true);
    handle.readyClock=this.sceneClock??0;
    handle.forestStart=mesh.forestStart??0;
    if(mesh.understory!=null&&mesh.understory<handle.count){
      handle.understory=mesh.understory;handle.understoryZ=mesh.understoryZ;
    }
    return handle;
  }
  appearance(handle,duration,clock=handle?.readyClock){
    if(!handle||handle.count===0)return 0;
    if(!Number.isFinite(clock))return 1;
    const alpha=smooth(0,duration,(this.sceneClock??0)-clock);
    if(alpha<1)this.visualTransition=true;
    return alpha;
  }
  reset(route,reuse=false,chase=false){
    this.departing=false;
    // One light ceramic shell, uploaded during preparation, never per frame.
    if(chase&&!this.pacer)this.pacer=this.device.upload(uPacerMesh());
    if(!chase&&this.pacer){this.device.dispose(this.pacer);this.pacer=null;}
    if(this.reefShoal){this.device.dispose(this.reefShoal);this.reefShoal=null;}
    if(typeof UHabitatFX!=='undefined')UHabitatFX.dispose(this);
    if(!reuse&&typeof UWild!=='undefined')UWild.dispose(this);
    this.disposeLayer(this.lower);this.lower=null;
    if(!reuse||this.layer?.route!==route){
      this.disposeLayer(this.layer);
      this.layer=this.newLayer(route);
    }
    this.clearBits();this.lastZ=null;this.heading=0;this.side=0;
    this.bump=0;this.clock=0;this.sprays=0;this.lastWetHit=null;
  }
  settleScenery(){
    // The title and a newly prepared ride have no previous view to blend
    // from. Present the prepared rows at full strength on the first frame.
    // New sections streamed during motion keep their own reveal clocks.
    const layer=this.layer,settled=this.sceneClock-BACKGROUND_APPEAR-1;
    for(const group of [layer.details,layer.proxies,layer.valley]){
      for(const h of group.values())h.readyClock=settled;
    }
  }
  prepareLower(drop,approach=0){
    // Only the three rows below the mouth can be seen from above.
    // If a concurrent unlock delayed a worker, keep the same preview
    // while it finishes the full valley. Never wait once near the lip.
    const wait=approach>43&&this.staging?.pendingRamp?.(drop);
    if(this.lower?.route.seed!==drop.lower.seed){
      this.disposeLayer(this.lower);
      if(wait){
        const entry=this.lower=this.newLayer(drop.lower,drop.below);
        entry.waitingRamp=true;
        refreshContacts(drop.lower,8);
        withRoute(drop.lower,()=>{
          for(let i=-1;i<=1;i++){this.addSurface(entry,i);this.prepareDetail(entry,i,true)}
        });
      }else this.lower=this.staging?.takeRamp(drop)??this.newLayer(drop.lower,drop.below);
    }
    if(this.lower.waitingRamp){
      if(wait)return;
      const ready=this.staging?.takeRamp(drop);
      if(ready){this.disposeLayer(this.lower);this.lower=ready}
      else this.lower.waitingRamp=false;
    }
    // Warm a full view from the catch ramp before the camera settles below.
    this.streamAround(this.lower,8,true,Math.hypot(drop.velocity[0],drop.velocity[2]));
  }
  readyThrough(layer,z){
    let i=Math.max(-1,Math.floor(z/SCENE_CHUNK)-1);
    while(layer.cells.has(i)&&layer.details.has(i))i++;
    return i-1;
  }
  farThrough(layer,z){
    let i=Math.max(-1,Math.floor(z/SCENE_CHUNK)-1);
    while(layer.distant.has(i)&&layer.proxies.has(i))i++;
    return i-1;
  }
  canStart(z=0){
    const view=UBRender.corridor(this),at=Math.floor(z/SCENE_CHUNK),v=Math.floor(z/VALLEY_SECTION);
    // Allow only the last, still invisible row to finish after launching.
    return this.readyThrough(this.layer,z)>=at+view.detail-1&&this.farThrough(this.layer,z)>=at+view.far-1&&
      this.layer.cells.has(at+view.ground-1)&&this.layer.valley.has(v+view.valley-1);
  }
  discardLower(){this.disposeLayer(this.lower);this.lower=null;}
  releaseRearCaster(layer,i){
    const row=layer.rearCasters.get(i);
    this.device.dispose(row.surface);this.device.dispose(row.detail);
    layer.rearCasters.delete(i);
    if(layer.crowns.delete(i))layer.shadeRevision=(layer.shadeRevision||0)+1;
  }
  invalidateChunk(layer,index,retain=false){
    if(layer.nextGround?.i===index)layer.nextGround=null;
    if(layer.prepared?.i===index)this.discardPrepared(layer);
    // The fallback only samples the projected canopy and trunks. Retain
    // their small descriptions through the same fade, never their meshes.
    const cast=retain&&this.device.renderPass;
    if(retain&&(cast||layer.crowns.has(index)))layer.rearCasters.set(index,{
      surface:cast?layer.cells.get(index):null,detail:cast?layer.details.get(index):null,coverage:1});
    if(!cast){this.device.dispose(layer.cells.get(index));this.device.dispose(layer.details.get(index));}
    if(!retain&&layer.crowns.delete(index))layer.shadeRevision=(layer.shadeRevision||0)+1;
    layer.cells.delete(index);layer.details.delete(index);
    this.device.dispose(layer.groundShadows.get(index));layer.groundShadows.delete(index);
    layer.biomeCells.delete(index);
    for(const h of layer.basinMeshes.get(index)||[])this.device.dispose(h);
    layer.basinMeshes.delete(index);layer.basins.delete(index);
    layer.last=null;
  }
  forShaft(layer,mouth,visit){
    if(!mouth)return;
    const r=(mouth.length??2.9)*U_TRAIL_HOLE_SCALE;
    for(let j=Math.floor((mouth.z-r)/SCENE_CHUNK);j<=Math.floor((mouth.z+r)/SCENE_CHUNK);j++){
      const handle=layer.cells.get(j);
      if(handle?.shaftRange?.count)visit(handle,j);
    }
  }
  enterLower(drop,land,limit){
    this.prepareLower(drop);
    const old=this.layer;
    this.layer=this.lower;this.lower=null;
    // Carry the current sunlight aim across the landing. The catch ramp
    // keeps its own (initially short) scenery fades and resident meshes.
    this.layer.view.lead=old.view?.lead??0;
    // A tall viewport can still see the arch on touchdown. Transfer only
    // the one or two wall-bearing buffers until the lens has passed them.
    const handles=[];
    this.forShaft(old,drop.mouth,(h,j)=>{
      handles.push(h);old.cells.delete(j);
    });
    if(handles.length)this.layer.arch={handles,offset:old.offset,until:drop.center[2]+drop.longAxis+1.6};
    this.disposeLayer(old);
    const route=this.layer.route;
    if(Number.isFinite(limit)){
      // Rebuild only the finish cell and cells containing now-excluded hazards.
      // Discarding every cell near the finish can erase the whole catch ramp.
      const last=Math.max(0,...this.layer.cells.keys())*SCENE_CHUNK+SCENE_CHUNK;
      const removed=[];
      for(let k=0;k<=Math.floor(last/ROUTE_SECTION);k++){
        for(const o of sectionContacts(route,k))if(o.z>=limit-(o.kind==='hole'?55:8))removed.push(o.z);
      }
      for(const i of this.layer.cells.keys()){
        const from=i*SCENE_CHUNK,to=from+SCENE_CHUNK;
        if(i===Math.floor(limit/SCENE_CHUNK)||removed.some(z=>z>=from-5&&z<=to+5))this.invalidateChunk(this.layer,i);
      }
    }
    route.limit=limit;route.window=null;
    this.clearBits();this.lastWetHit=null;
    this.heading=0;this.side=land.x*.65;this.lastZ=land.z;
    this.bump=clamp(land.impact/23,.35,.92);

  }
  biomeStamp(route,index,width=SCENE_CHUNK){
    // The title can show Redwood before a progression plan exists. A solo
    // start reuses that landscape. Give both the same placement identity so
    // the first frame never crossfades a second copy of the entire forest.
    if(!route.biome&&!route.trailheadArt)return '';
    const p=index*width;
    // Include both shoulders of the blended transition and the midpoint art roster.
    return [-36,0,width*.5,width,width+36].map(d=>{
      const f=route.biome?biomeField(route,p+d):[0,0,0];
      return f[0]+'.'+f[1]+'.'+Math.round(100*f[2]);
    }).join(':');
  }
  discardBiomeRepair(layer){
    if(!layer.biomeRepair)return;
    this.staging?.cancelRepair?.(layer);
    this.disposeLayer(layer.biomeRepair.next);
    layer.biomeRepair=null;
  }
  farBiomePair(i,route){
    const steps=this.farSteps(i,route);
    let step;
    do{step=steps.next();}while(!step.done);
    return step.value;
  }
  *farSteps(i,route){
    const surface=new UMesh(192),trees=new UMesh(512);uTrailDistance(surface,i);
    yield;
    trees.impostors=!!route.expedition&&U_JOURNEY.render.impostors;
    if(!route.depth||i>=3){
      const clearing=!!route.expedition&&UTraverse.reserve(route,i*SCENE_CHUNK+8);
      const id=route.biome?biomeId(route,i*SCENE_CHUNK+8):0;
      if(this.device.renderPass&&this.device.textures?.garden&&uJourneyArt(route)){
        trees.garden=true;trees.habitatId=id;
      }
      if(!clearing){
        if(id&&typeof uBiomeDistance==='function')uBiomeDistance(trees,i,route.seed,id);
        else uForestDistance(trees,i,route.seed);
        if((route.biome||route.trailheadArt)&&typeof u27Render==='function')u27Render('far',trees,i,route.seed,id);
        if(typeof uHabitatLandmark==='function'&&uJourneyArt(route))uHabitatLandmark(trees,i,route.seed,id,true);
      }
      if(typeof UUnderstory!=='undefined'&&uJourneyArt(route))UUnderstory.details(trees,i,route.seed,id,true,clearing);
    }
    yield;
    return [this.device.upload(surface),this.uploadScenery(trees)];
  }
  *valleySteps(i,route){
    const mesh=yield* uValleySteps(i,route.seed,this.device);
    yield;
    return [this.uploadScenery(mesh)];
  }
  discardBackdrop(layer,key){
    const job=layer[key];
    if(job?.ready)for(const h of job.ready)this.device.dispose(h);
    layer[key]=null;
  }
  // At most one unseen pair and one unseen ridge. A change of speed or a
  // late frame can promote a job without restarting its mesh or fade.
  backdrop(layer,key,i,finish){
    let job=layer[key];
    if(job&&job.i!==i){this.discardBackdrop(layer,key);job=null;}
    const far=key==='nextFar',route=layer.route;
    if(!job){
      if(finish)return far?this.farBiomePair(i,route):[this.uploadScenery(uValleySection(i,route.seed,this.device))];
      job=layer[key]={i,steps:far?this.farSteps(i,route):this.valleySteps(i,route),ready:null};
    }
    while(!job.ready){
      const step=job.steps.next();
      if(step.done)job.ready=step.value;
      if(!finish)return;
    }
    layer[key]=null;
    job.ready.at(-1).readyClock=this.sceneClock??0;
    return job.ready;
  }
  *surfaceSteps(route,i,immediate){
    const surface=new UMesh(1024);
    surface.small=this.device.mode==='software'||this.worldCoarse;
    if(immediate)uTrailChunk(surface,i);
    else {yield* uTrailSteps(surface,i);yield;}
    uPropsChunk(surface,i,route.seed,'contacts');
    if(Number.isFinite(route.limit)&&Math.floor(route.limit/SCENE_CHUNK)===i)this.finishGate(surface,route.limit);
    return surface;
  }
  // Keep a single CPU mesh outside the visible corridor. A late crossing
  // completes the same rows. Only promotion allocates a device handle.
  addSurface(layer,i,finish=true){
    const route=layer.route;
    let job=layer.nextGround;
    if(!job||job.i!==i||job.limit!==route.limit)
      job=layer.nextGround={i,limit:route.limit,steps:this.surfaceSteps(route,i,finish),ready:null};
    while(!job.ready){
      const step=job.steps.next();
      if(step.done)job.ready=step.value;
      if(!finish)break;
    }
    if(!finish)return;
    layer.nextGround=null;
    layer.cells.set(i,this.device.upload(job.ready));
    if(route.biome)layer.biomeCells.set(i,this.biomeStamp(route,i));
  }
  addBackdrop(layer,i,vale){
    if(vale){
      layer.valley.set(i,this.backdrop(layer,'nextValley',i,true)[0]);
      if(layer.route.biome)layer.biomeVale.set(i,this.biomeStamp(layer.route,i,VALLEY_SECTION));
    }else{
      const [surface,trees]=this.backdrop(layer,'nextFar',i,true);
      layer.distant.set(i,surface);layer.proxies.set(i,trees);
      if(layer.route.biome)layer.biomeFar.set(i,this.biomeStamp(layer.route,i));
    }
  }
  prepareAhead(layer,z,travel){
    const cell=Math.floor(z/SCENE_CHUNK),section=Math.floor(z/VALLEY_SECTION);
    const limit=layer.route.limit??Infinity,needValley=(section+1)*VALLEY_SECTION<=limit;
    if((cell+1)*SCENE_CHUNK>limit)return;
    const base=UBRender.corridor(this),v=layer.view||base;
    // Leave five local detail steps and the crossing frame in reserve.
    // Near the deadline consume ready work or start locally at once.
    const next=layer.detailFront+1,slack=(next-base.detail)*SCENE_CHUNK-z>6*travel;
    this.staging?.ahead(layer,z,slack);
    const pending=slack&&!layer.prepared&&this.staging?.pendingDetail(layer,next);
    const ground=cell+v.ground,near=cell+v.detail,far=cell+v.far,vale=section+v.valley;
    const growing=layer.groundFront<ground||layer.detailFront<near||layer.farFront<far||
      (needValley&&layer.valleyFront<vale);
    if(!growing&&layer.nextGround?.ready&&layer.prepared?.ready&&layer.nextFar?.ready&&(!needValley||layer.nextValley?.ready))return;
    // At 0.8 m per frame a normal 16 m cell has only twenty frames for
    // all four jobs. Always make progress, then use spare time on cheap
    // rows. The first upload (possibly a terrain/tree pair) ends the frame.
    const fast=growing||travel>.8;
    const timed=fast&&typeof performance!=='undefined',deadline=timed?performance.now()+.7:0;
    withRoute(layer.route,()=>{
      for(let n=0;n<3;n++){
        // The nearest deadline is the first point at which the ball would
        // consume a minimum reserve. Prioritise that over optional distance.
        const extend=layer.groundFront<ground;
        const g=extend?layer.groundFront-base.ground:Infinity;
        const d=!pending&&(layer.detailFront<near||!layer.prepared?.ready)&&layer.cells.has(layer.detailFront+1)?
          layer.detailFront-base.detail:Infinity;
        const f=layer.farFront<far||!layer.nextFar?.ready?layer.farFront-base.far:Infinity;
        const r=needValley&&(layer.valleyFront<vale||!layer.nextValley?.ready)?
          (layer.valleyFront-base.valley+1)*VALLEY_SECTION/SCENE_CHUNK-1:Infinity;
        const due=Math.min(g,d,f,r);
        // Required ground unlocks the following detail cells. If no job
        // has a deadline, use the idle slice to prepare the next surface.
        if(due===g){
          const i=layer.groundFront+1;
          if(!layer.nextGround?.ready)this.addSurface(layer,i,false);
          if(layer.nextGround?.ready){
            if(extend){this.addSurface(layer,i);layer.groundFront=i;}
            break;
          }
        }else if(due===d){
          const i=layer.detailFront+1;
          if(!layer.prepared?.ready)this.prepareDetail(layer,i,false);
          if(layer.prepared?.ready){
            if(i<=near){this.prepareDetail(layer,i,true);layer.detailFront=i;}
            break;
          }
        }else{
          const ridge=due===r,key=ridge?'nextValley':'nextFar',field=ridge?'valleyFront':'farFront';
          const i=layer[field]+1;
          if(!layer[key]?.ready)this.backdrop(layer,key,i,false);
          if(layer[key]?.ready){
            if(i<=(ridge?vale:far)){this.addBackdrop(layer,i,ridge);layer[field]=i;}
            break;
          }
        }
        if(!fast||(timed&&performance.now()>=deadline))break;
      }
    });
  }
  prepareBiomeRevision(layer,z=0){
    const route=layer.route,plan=route.biome;
    if(!plan)return false;
    if(layer.bioRev!==plan.rev){
      layer.nextGround=null;
      this.discardPrepared(layer);this.discardBiomeRepair(layer);layer.bioRev=plan.rev;layer.last=null;
      this.discardBackdrop(layer,'nextFar');this.discardBackdrop(layer,'nextValley');
      const todo=[];
      for(const [kind,items,last] of [['near',layer.cells,layer.biomeCells],
          ['far',layer.distant,layer.biomeFar],['vale',layer.valley,layer.biomeVale]]){
        for(const i of items.keys()){
          const stamp=this.biomeStamp(route,i,kind==='vale'?VALLEY_SECTION:SCENE_CHUNK);
          if(last.get(i)!==stamp)todo.push({kind,i});
        }
      }
      if(todo.length||route.expedition&&this.staging){
        const p=layer.biomeRepair={todo,next:this.newLayer(route,layer.offset)};
        this.staging?.beginRepair?.(layer,p,z);
      }
    }
    const p=layer.biomeRepair;if(!p)return false;
    if(p.job){
      if(this.staging?.pendingRepair(layer,z))return false;
      const ready=this.staging?.takeRepair(layer);
      if(ready){p.next=ready;p.todo.length=0}
      else this.staging?.cancelRepair(layer);
      p.job=null;p.holds=null;
    }
    // At speed even the high-detail ground may already cross an upcoming
    // unlock. Keep the existing surface, trees and shadows in service until
    // all changed rows agree on the new banks. Reuse normal cell builders.
    const {todo,next}=p;
    for(let n=0;n<2&&todo.length;n++){
      const {kind,i}=todo.shift();
      if(kind==='near'){
        if(!layer.cells.has(i))continue;
        this.addSurface(next,i);
        if(layer.details.has(i))this.prepareDetail(next,i,true);
        break;
      }
      if((kind==='far'?layer.distant:layer.valley).has(i))this.addBackdrop(next,i,kind==='vale');
    }
    if(todo.length)return true;
    // Exchange ownership so disposal handles both superseded meshes and
    // replacements passed by the rider while the revision was cooking.
    for(const keys of [['cells','biomeCells','basins','basinMeshes'],
        ['details','crowns','groundShadows'],['proxies','distant','biomeFar'],['valley','biomeVale']]){
      const group=keys[0];
      for(const [i,h] of next[group]){
        if(!layer[group].has(i))continue;
        if(group!=='cells')h.readyClock=layer[group].get(i).readyClock;
        for(const key of keys){
          const a=layer[key],b=next[key],old=a.get(i);
          if(b.has(i))a.set(i,b.get(i));else a.delete(i);
          if(old!==undefined)b.set(i,old);else b.delete(i);
        }
      }
    }
    layer.shadeRevision=(layer.shadeRevision||0)+1;
    for(const [k,e] of next.landmarks||[]){
      const cache=layer.landmarks??=new Map(),old=cache.get(k);
      cache.set(k,e);
      if(old)next.landmarks.set(k,old);else next.landmarks.delete(k);
    }
    this.discardBiomeRepair(layer);return false;
  }
  // Prepare the next scenery section in the gaps between terrain uploads.
  // The pending mesh is invisible: it joins the exact same cell, stamp and
  // fade path as a synchronous build. Only one job per map is in flight.
  *detailSteps(route,i){
    // Painted contact patches are only for renderers without a light map.
    // Do not generate, upload or blend them under real shadow casters.
    const mesh=new UMesh(4608),groundShade=this.device.renderPass?null:new UMesh(),crowns=[];
    mesh.software=this.device.mode==='software';
    mesh.small=mesh.software||this.worldCoarse;
    uTrailDecorChunk(mesh,i,route.seed);
    yield;
    // Keep tall trees from intersecting the upper track above a fresh catch ramp.
    const planted=!route.depth||i>=3;
    const clearing=planted&&!!route.expedition&&UTraverse.reserve(route,i*SCENE_CHUNK+8);
    const forest=planted&&!clearing,id=route.biome?biomeId(route,i*SCENE_CHUNK+8):0;
    if(this.device.renderPass&&this.device.textures?.garden&&uJourneyArt(route)){
      mesh.garden=true;mesh.habitatId=id;
    }
    if(forest){
      if(id&&typeof uBiomeScenery==='function')uBiomeScenery(mesh,i,route.seed,id,groundShade,crowns);
      else uForestChunk(mesh,i,route.seed,groundShade,crowns);
    }
    yield;
    // Reserve the existing ecology allowance (including reef and desert props)
    // before any optional trail litter is added.
    if(forest&&(route.biome||route.trailheadArt)&&typeof u27Render==='function')u27Render('near',mesh,i,route.seed,id,groundShade,crowns);
    yield;
    uPropsChunk(mesh,i,route.seed,'decor');
    if(forest&&route.passageArt&&typeof uPassageDecor==='function')uPassageDecor(mesh,i,route);
    if(forest&&typeof uHabitatLandmark==='function'&&uJourneyArt(route))uHabitatLandmark(mesh,i,route.seed,id,false,crowns,groundShade);
    if(planted&&typeof UUnderstory!=='undefined'&&uJourneyArt(route))UUnderstory.details(mesh,i,route.seed,id,false,clearing);
    yield;
    if(mesh.breakers)crowns.breakers=mesh.breakers;
    return {crowns,shade:groundShade?.triangles?this.device.upload(groundShade):null,detail:this.uploadScenery(mesh)};
  }
  discardPrepared(layer){
    const p=layer.prepared;layer.prepared=null;
    if(p?.ready){
      this.device.dispose(p.ready.detail);
      if(p.ready.shade)this.device.dispose(p.ready.shade);
    }
  }
  prepareDetail(layer,i,finish){
    let job=layer.prepared;
    if(job&&job.i!==i){this.discardPrepared(layer);job=null;}
    if(!job){
      const ready=this.staging?.take(layer,'detail',i);
      if(ready)this.device.attach(ready.detail);
      job=layer.prepared={i,steps:ready?null:this.detailSteps(layer.route,i),ready};
    }
    // A worker can supply the entire cell at once. Keep it staged until
    // the same promotion call that releases an incremental build.
    if(job.ready&&!finish)return;
    while(!job.ready){
      const step=job.steps.next();
      if(step.done)job.ready=step.value;
      if(!finish)return;
    }
    const {crowns,shade,detail}=job.ready;
    layer.prepared=null;
    if(crowns.length||crowns.wood?.length||crowns.wetFeet?.length||crowns.breakers){layer.crowns.set(i,crowns);layer.shadeRevision=(layer.shadeRevision||0)+1;}
    if(shade)layer.groundShadows.set(i,shade);
    detail.readyClock=this.sceneClock;
    layer.details.set(i,detail);
  }
  trimCells(layer,z,first,last,pending,changed){
    const keepRear=layer===this.layer&&!pending&&!this.flight;
    if(changed)for(const i of layer.cells.keys()){
      if(i<first||i>last)this.invalidateChunk(layer,i,
        keepRear&&i<first&&i>=first-REAR_CAST_CELLS&&layer.details.has(i));
    }
    // Measure from the trailing seam every frame, even when streaming has
    // nothing to build. Retired meshes never participate in floor queries,
    // contacts, corridor readiness or the separate Freecam view.
    for(const [i,row] of layer.rearCasters){
      const behind=z/SCENE_CHUNK-(i+1);
      if(!keepRear||i>=first||behind>=REAR_CAST_CELLS+1){this.releaseRearCaster(layer,i);continue;}
      const coverage=1-smooth(REAR_CAST_CELLS-1,REAR_CAST_CELLS+1,behind);
      if(coverage===row.coverage)continue;
      row.coverage=coverage;
      const crowns=layer.crowns.get(i);
      if(crowns){crowns.shadowWeight=coverage;layer.shadeRevision=(layer.shadeRevision||0)+1;}
    }
  }
  streamAround(layer,z,pending=false,speed=0){
    const current=Math.floor(z/SCENE_CHUNK),first=Math.max(-1,current-1);
    // A row boundary can demand only the old minimum. Extra rows are
    // promoted in quiet frames and keep their absolute index on braking.
    const base=UBRender.corridor(this),section=Math.floor(z/VALLEY_SECTION);
    const last=layer.groundFront=Math.max(layer.groundFront,current+base.ground);
    const detailLast=layer.detailFront=Math.max(layer.detailFront,current+base.detail);
    const farLast=layer.farFront=Math.max(layer.farFront,current+base.far);
    const valleyLast=layer.valleyFront=Math.max(layer.valleyFront,section+base.valley);
    UBRender.lookahead(layer,base,z,pending?0:speed,this.sceneClock??0);
    const token=[current,section,pending,layer.route.biome?.rev??0].join(':');
    this.trimCells(layer,z,first,last,pending,layer.last!==token);
    if(layer.last===token&&(!layer.biomeRepair?.job||this.staging?.pendingRepair(layer,z)))return;
    const route=layer.route;
    if(!pending&&this.staging&&typeof UWild!=='undefined')UWild.warm(this,route,z);
    refreshContacts(route,z);
    withRoute(route,()=>{
      let unfinished=this.prepareBiomeRevision(layer,z);
      if(route.expedition)USites.prepare(this,layer,z);
      // Prime the visible approach on a cold start, then pace incremental uploads.
      const cold=layer.cells.size===0;
      let wroteTerrain=false;
      let terrainBudget=cold?(pending?3:6):pending?2:3;
      for(let i=first;i<=last;i++){
        if(layer.cells.has(i))continue;
        if(!terrainBudget--){unfinished=true;break;}
        this.addSurface(layer,i);wroteTerrain=true;
      }
      let distantBudget=pending?5:3;
      for(let i=first;i<=farLast;i++){
        if(layer.distant.has(i))continue;
        if(!distantBudget--){unfinished=true;break;}
        this.addBackdrop(layer,i,false);
      }
      for(const [i,h] of layer.distant)if(i<first||i>farLast){
        this.device.dispose(h);this.device.dispose(layer.proxies.get(i));
        layer.distant.delete(i);layer.proxies.delete(i);layer.biomeFar.delete(i);
      }
      let detailBudget=pending?2:layer.details.size===0?2:1;
      // Preserve cold starts and catch ramps. On a live trail a two-cell
      // hollow can push the detail seam back three cells. Keep six in reserve
      // through frame stalls, still building at most one detail per frame.
      const reserve=!pending&&layer.distant.has(farLast)?6:2;
      for(let i=first;i<=detailLast;i++){
        if(layer.details.has(i))continue;
        const staged=layer.prepared?.i===i&&layer.prepared.ready;
        if(!layer.cells.has(i)||!detailBudget--||(wroteTerrain&&i>current+reserve&&!staged)){
          unfinished=true;break;
        }
        this.prepareDetail(layer,i,true);
      }
      const valleyKeys=new Set();
      let farBudget=pending?2:1;
      for(let k=section-1;k<=valleyLast;k++){
        valleyKeys.add(k);
        if(!layer.valley.has(k)){
          if(farBudget<=0){unfinished=true;continue;}
          this.addBackdrop(layer,k,true);farBudget--;
        }
      }
      for(const [key,h] of layer.valley){
        if(!valleyKeys.has(key)){this.device.dispose(h);layer.valley.delete(key);layer.biomeVale.delete(key);}
      }
      if(!unfinished)layer.last=token;
    });
  }
  finishGate(mesh,z){
    const p=(x,y,d=0)=>uPoint(z+d,x,y);
    const frame=[.63,.37,.18],chalk=[.91,.84,.64],dark=[.14,.20,.16];
    for(const side of [-1,1]){
      const x=side*4.86;
      mesh.quad(p(x-.20,-.35),p(x+.20,-.35),p(x+.20,4.55),p(x-.20,4.55),1,frame);
      mesh.quad(p(x+.20,-.35,-.18),p(x+.20,-.35,.18),p(x+.20,4.55,.18),p(x+.20,4.55,-.18),1,frame);
    }
    for(let i=0;i<16;i++){
      const x=-4.85+i*.606;
      for(let j=0;j<2;j++){
        mesh.quad(p(x,3.55+j*.36),p(x+.606,3.55+j*.36),p(x+.606,3.91+j*.36),p(x,3.91+j*.36),0,(i+j)%2?dark:chalk);
      }
      mesh.quad(p(x,.034,-.24),p(x+.606,.034,-.24),p(x+.606,.034,.24),p(x,.034,.24),0,i%2?dark:chalk);
    }
  }
  enterHollow(o,s,lip){
    this.clearBits();this.lastWetHit=null;
    if(this.reducedMotion)return;
    const rng=stream((o.z*1759)|0);
    const point=uPoint(lip.z,lip.x,uTreadHeight(lip.z,lip.x)+.05);
    for(let i=0;i<8;i++){
      const heading=Math.atan(slopeX(lip.z)),side=(rng()-.5)*1.30,forward=.45+rng()*.95;
      this.emitBit({kind:'chip',station:o.z,x:point[0]+side*.17,y:point[1]+rng()*.12,z:point[2],
        dx:forward*Math.sin(heading)+side*Math.cos(heading),dy:.2+rng()*.8,
        dz:forward*Math.cos(heading)-side*Math.sin(heading),scale:.035+rng()*.045,
        yaw:rng()*6,roll:rng()*4,spin:rng()*7-3.5,age:0,life:.31+rng()*.20,strength:1});
    }
  }
  clearBits(){
    const free=this.freeBits??=[];
    for(const bit of this.bits)if(free.length<TRAIL_BITS)free.push(bit);
    this.bits.length=0;
  }
  emitBit(fields){
    if(this.bits.length>=TRAIL_BITS)return;
    const free=this.freeBits??=[];
    const route=this.layer?.route;
    if(typeof UHabitatFX!=='undefined'&&route&&(uJourneyArt(route)||fields.impact)&&Number.isFinite(fields.station)){
      UHabitatFX.spawn(biomeId(route,fields.station),fields,fields.impact);
    }
    this.bits.push(Object.assign(free.pop()||{},{art:null,gravity:null,flutter:0,station:null,fragment:null,impact:null},fields));
  }
  burst(kind,s,depth=0,contact=null){
    if(this.reducedMotion)return;
    const rng=stream((s.z*193)|0),wet=kind==='puddle',leaf=kind==='leaf',dust=kind==='land';
    const software=this.device?.mode==='software',energy=clamp(s.speed/37,.21,1);
    const count=wet?Math.ceil((software?12:19)*(.42+.58*energy)*(.45+.55*depth)):
      leaf?(software?11:15):dust?(software?6:9):5;
    const angle=Math.atan(slopeX(s.z)),sin=Math.sin(angle),cos=Math.cos(angle);
    const origin=uPoint(s.z,s.x,uTreadHeight(s.z,s.x)+.05);
    for(let i=0;i<count&&this.bits.length<TRAIL_BITS;i++){
      const side=i%2?-1:1,across=side*(.21+rng()*.30);
      const along=s.speed*(wet?.28+rng()*.39:.15+rng()*.29),out=side*(wet?(1.15+energy*(1.9+rng()*2.9))*depth:1.04+rng()*2.2);
      this.emitBit({station:contact?.z??s.z,impact:kind,kind:wet?'droplet':leaf?['leaf','leaf1','leaf2','leaf3'][i%4]:dust?'dust':'chip',
        x:origin[0]+across*cos,y:origin[1]+.045,z:origin[2]-across*sin,dx:along*sin+out*cos,
        dy:wet?1.15+depth*energy*(1.7+rng()*3.3):dust?.22+rng()*.91:1.15+rng()*2.36,dz:along*cos-out*sin,
        scale:wet?(.045+rng()*.073)*(.75+.25*depth):leaf?.145+rng()*.17:dust?.095+rng()*.15:.06+rng()*.067,
        yaw:rng()*6,roll:rng()*4,spin:rng()*5-2.5,age:0,life:wet?.29+rng()*.26:dust?.31+rng()*.19:.66+rng()*.32,
        strength:wet?.58+.30*depth:dust?.34:1});
    }
  }
  basinCell(layer,index){
    if(!layer.cells.has(index))return [];
    if(!layer.basins.has(index))layer.basins.set(index,uBasinLayout(layer.route,index));
    return layer.basins.get(index);
  }
  waterContact(z0,x0,s,weather){
    const layer=this.layer;
    if(!layer||!weather||weather.pools<.22||(weather.marine?.[0]??0)>.65)return 0;
    for(let j=Math.floor((z0-2.2)/SCENE_CHUNK);j<=Math.floor((s.z+2.2)/SCENE_CHUNK);j++)for(const p of this.basinCell(layer,j)){
      if(this.lastWetHit===p.id)continue;
      const amount=uBasinLevel(p,weather.pools),entry=uBasinContact(p,amount,z0,x0,s.z,s.x);
      if(!entry)continue;
      this.lastWetHit=p.id;
      if(this.explore?.active)this.explore.fx.splash=1;this.sprays++;
      this.burst('puddle',{...entry,speed:s.speed},amount);
      return amount;
    }
    return 0;
  }
  drawBasins(layer,z,weather){
    const d=this.device,max=d.mode==='software'?WATER_CPU_POOLS:WATER_GL_POOLS;
    const first=Math.floor((z-(this.flight?49:9))/SCENE_CHUNK),last=Math.floor((z+(d.mode==='software'?41:63))/SCENE_CHUNK);
    let count=0,target=null;
    for(const [index,list] of layer.basinMeshes)if(index<first||index>last){
      for(const h of list)d.dispose(h);layer.basinMeshes.delete(index);
    }
    for(let j=first;j<=last&&count<max;j++){
      const list=this.basinCell(layer,j);
      for(let k=0;k<list.length&&count<max;k++){
        const p=list[k],amount=uBasinLevel(p,weather.pools);
        if(amount<.006&&(!p.wear||weather.world))continue;
        if(!layer.basinMeshes.has(j))layer.basinMeshes.set(j,[]);
        const meshes=layer.basinMeshes.get(j);
        if(!meshes[k])meshes[k]=d.upload(uBasinMesh(p));
        const alpha=1-smooth(d.mode==='software'?26:37,d.mode==='software'?43:64,this.flight?Math.abs(p.z-z):p.z-z);
        if(alpha>.004){
          const ripple=weather.reduced?0:1-smooth(8,21,Math.abs(p.z-z));
          d.draw(meshes[k],{offset:layer.offset,opacity:alpha,pool:[amount,p.phase,weather.world?0:p.wear,ripple]});
          count++;
          if(!target&&amount>.20&&p.z>=z-2)target=[p.z-z,p.x];
        }
      }
    }
    this.visibleBasins=count;this.nextBasin=target;
  }

  updateCamera(s,dt){
    const yaw=Math.atan(slopeX(s.z+2.7)),side=s.x*.65;
    if(this.lastZ===null){this.heading=yaw;this.side=side;}
    this.heading+=(yaw-this.heading)*(1-Math.exp(-dt*5.0));
    this.side+=(side-this.side)*(1-Math.exp(-dt*3.4));
    this.bump*=Math.exp(-dt*9);this.lastZ=s.z;
  }
  outsidePose(layer,z,x,hop,aspect,menu=false,side=this.side,yaw=this.heading,bump=this.bump){
    return withRoute(layer.route,()=>{
      const fov=.840+.020*(menu?0:1)+Math.max(0,1.22-aspect)*.30;
      const surface=uTreadHeight(z,x);
      // Match the exact diagonal and shoulder of the visible road. Keep the
      // mouth sampler authoritative through the lip and the shaft transition.
      const deck=layer.route.expedition&&!menu&&!uTrailHole(Math.floor(z/16));
      const ball=deck?uDetailTread(z,x,BALL_RADIUS+hop):uPoint(z,x,surface+BALL_RADIUS+hop);
      const portrait=aspect<1.04;
      const eye=uPoint(z-(menu?(portrait?6.65:4.85):5.25),side+(menu?-.68:0),0);
      eye[1]=Math.max(altitude(z)+(menu?2.54:3.42),eye[1]+.90)+(this.reducedMotion?hop*.08:hop*.14+bump*.10);
      // Move only the trailhead camera. Aim the menu's ball into clear space,
      // with extra height above the controls on a phone in portrait.
      const sight=Math.atan2(ball[0]-eye[0],ball[2]-eye[2]);
      const bearing=menu?sight-(portrait?0:Math.atan(Math.min(.86,.386*aspect)*Math.tan(fov*.5))):yaw;
      const sx=Math.sin(bearing),sz=Math.cos(bearing);
      const depth=Math.max(2.4,(ball[0]-eye[0])*sx+(ball[2]-eye[2])*sz);
      const pitch=Math.atan2(eye[1]-(ball[1]-hop),depth)-Math.atan((menu?(portrait?-.27:.19):.48)*Math.tan(fov*.5));
      const target=[eye[0]+10.5*sx,eye[1]-Math.tan(pitch)*10.5,eye[2]+10.5*sz];
      return {eye:move3(eye,layer.offset),target:move3(target,layer.offset),ball:move3(ball,layer.offset),fov,heading:yaw};
    });
  }
  dropPose(drop,aspect){
    const p=drop.position,land=shaftLanding(drop),start=drop.camera||
      this.outsidePose(this.layer,drop.mouth.z,drop.mouth.x,0,aspect);
    const lower=this.outsidePose(this.lower,land.z,land.x,0,aspect,false,land.x*.65,0,0);
    const remaining=p[1]-land.y;
    if(remaining<=.04)return {...lower,ball:p};

    // Travel over the opening before descending. An uphill lip can start
    // above the centre of the cut, so depth alone starts the move too late.
    const {center:c,c:cs,n:sn,age}=drop;
    const enter=smooth(.008,.434,age),sink=smooth(.107,.537,age);
    const bx=(p[0]-c[0])*cs-(p[2]-c[2])*sn,bz=(p[0]-c[0])*sn+(p[2]-c[2])*cs;
    const retreat=smooth(.25,1.96,-bz);
    const lift=2.19+.56*retreat;
    const settle=1-smooth(.04,4.42,remaining);
    const height=start.eye[1]+(p[1]+lift-start.eye[1])*sink;
    const y=height+(lower.eye[1]-height)*settle;
    const dip=c[1]-BALL_RADIUS-y;
    // Keep room for the near plane, the jagged surface and the taper of
    // the actual wall. Centre the lens a little when the ball hits a side.
    const taper=1-.19*clamp(dip/SHAFT_DEPTH,0,1);
    const dx=.49*bx,dz=-1.52+.44*bz;
    const scale=1/Math.max(1,Math.hypot(dx/(drop.shortAxis*taper-.35),dz/(drop.longAxis*taper-.37)));
    const follow=[c[0]+(dx*cs+dz*sn)*scale,y,c[2]+(dz*cs-dx*sn)*scale];
    const eye=mix3(start.eye,follow,enter);
    eye[1]=y;
    // The lens clears the neck before pulling back onto the lower trail.
    eye[0]+=(lower.eye[0]-eye[0])*settle;
    eye[2]+=(lower.eye[2]-eye[2])*settle;

    const field=lower.fov+.239*enter*(1-settle);
    const align=smooth(.012,.43,age);
    const heading=start.heading*(1-align)+drop.yaw*align*(1-settle);
    // Keep the horizon stable if a bounce puts the ball almost directly
    // below the eye. Follow its motion in pitch without yawing through 180°.
    const ax=p[0]-eye[0],ay=p[1]-eye[1],az=p[2]-eye[2];
    const bearing=Math.atan2(ax*Math.cos(heading)-az*Math.sin(heading),
      Math.max(1.48,az*Math.cos(heading)+ax*Math.sin(heading)));
    const yaw=heading+bearing*align*(1-settle);
    const sy=Math.sin(yaw),cy=Math.cos(yaw);
    const pitch=Math.atan2(ay,Math.max(.15,ax*sy+az*cy))+.10*(1-settle);
    const target=[eye[0]+sy*6*Math.cos(pitch),eye[1]+Math.sin(pitch)*6,eye[2]+cy*6*Math.cos(pitch)];
    return {eye,target:mix3(mix3(start.target,target,align),lower.target,settle),ball:p,heading,fov:field};
  }
  shaftContactBits(drop){
    const hit=drop.wallHit;
    if(!hit||drop.drawnWallHit===hit.age)return;
    drop.drawnWallHit=hit.age;
    const rng=stream(drop.mouth.i^Math.imul(Math.round(hit.age*144),849763)^0x518dd161);
    const n=hit.normal,p=hit.p.map((v,i)=>v+n[i]*.60-this.layer.offset[i]);
    const nBits=Math.round(clamp(hit.speed*.42,3,8));
    for(let i=0;i<nBits&&this.bits.length<64;i++){
      const side=rng()-.5,push=.64+rng()*1.7;
      this.emitBit({kind:'chip',station:drop.mouth.z,x:p[0]-n[2]*side*.26,y:p[1]+(rng()-.5)*.24,z:p[2]+n[0]*side*.26,
        dx:-n[0]*push-n[2]*side*1.6,dy:(rng()-.47)*2.1,dz:-n[2]*push+n[0]*side*1.6,
        scale:.036+rng()*.055,yaw:rng()*6,roll:rng()*4,spin:rng()*9-4.5,age:0,life:.27+rng()*.23,strength:1});
    }
  }
  // Lazily create the one fallback if WebGL2 is unavailable or the driver
  // switches to the basic renderer during a ride.
  drawProxy(point,offset,grade,yaw,size,opacity){
    const h=this.effects.shadow??=this.device.upload(uEffectsMesh('shadow'));
    this.device.draw(h,{offset:move3(point,offset),rotation:[Math.atan(grade),yaw,0],
      scale:[size,1,size*1.12],opacity,shadow:true});
  }
  drawLowerShadow(drop){
    const land=shaftLanding(drop),height=drop.position[1]-land.y;
    const opacity=.78*(1-smooth(.08,4.2,height))/(1+Math.max(0,height)*.58);
    if(opacity<.012)return;
    const route=this.lower.route,offset=this.lower.offset;
    withRoute(route,()=>{
      const point=uPoint(land.z,land.x,uTreadHeight(land.z,land.x)+.051);
      const yaw=Math.atan(slopeX(land.z)),grade=-(altitude(land.z+.5)-altitude(land.z-.5));
      const size=.91+Math.max(0,height)*.22;
      this.drawProxy(point,offset,grade,yaw,size,opacity);
    });
  }
  drawBits(dt){
    const d=this.device,free=this.freeBits??=[];
    let write=0;
    for(let i=0;i<this.bits.length;i++){
      const b=this.bits[i];b.age+=dt;
      if(b.age>b.life){free.push(b);continue;}
      b.x+=b.dx*dt;b.y+=b.dy*dt;b.z+=b.dz*dt;
      b.dy-=(b.gravity??(b.kind==='dust'?3.1:b.kind.startsWith('leaf')?6.1:12))*dt;
      if(b.flutter)b.x+=b.flutter*Math.sin(b.age*9+b.yaw)*dt;
      b.roll+=b.spin*dt;
      const fade=1-smooth(b.life*.40,b.life,b.age),isWater=b.kind==='droplet';
      const k=b.scale*(b.kind==='dust'?1+.64*b.age:1-.63*(1-fade));
      const art=b.art==null?this.effects[b.kind]:UHabitatFX.handle(this,b);
      d.draw(art,{offset:move3([b.x,b.y,b.z],this.layer.offset),rotation:[b.roll,b.yaw,b.age*2],
        scale:isWater?[k,k*(1+Math.min(.34,Math.abs(b.dy)*.044)),k]:[k,k,k],
        opacity:b.strength*fade,airFade:1.32});
      this.bits[write++]=b;
    }
    this.bits.length=write;
  }


  drawDetail(h,opts,view){
    if(!h?.count)return;
    const d=this.device;
    if(h.understory==null){d.draw(h,opts);return;}
    // A detail cell holds the large trees first, then its small plants. Split
    // the range only on the approach so the trees never share a grass fade.
    const delta=Math.abs(d.cam.eye[2]-opts.offset[2]-h.understoryZ);
    const end=(view||UBRender.corridor(this)).cover;
    const amount=1-smooth(end*.67,end,delta);
    if(amount===1){d.draw(h,opts);return;}
    if(h.understory)d.draw(h,{...opts,count:h.understory});
    if(amount>0)d.draw(h,{...opts,from:h.understory,coverage:amount*(opts.coverage??1)});
  }
  drawLayer(layer,{background=true,through=Infinity,z=0,opening=0,vista=1}={}){
    if(!this.flight&&background&&this.explore?.active&&layer===this.layer&&U_JOURNEY.render.occlusion&&
        this.readyThrough(layer,z)>=Math.floor(z/16)+4&&this.device.cam.inside===0)
      (this.cover??=new UBankCover()).begin(layer,this.device.cam,z);
    if(typeof UWild!=='undefined')UWild.draw(this,layer,background,through);
    if(background&&layer.landmarks)USites.draw(this,layer);
    if(this.flight)return this.flight.renderLayer(layer,{background,through,opening});
    const d=this.device,cell=Math.floor(z/SCENE_CHUNK),first=Math.max(-1,cell-1),software=d.mode==='software';
    const offset=layer.offset,eye=d.cam.eye[2]-offset[2],opts={offset};
    const view=layer.view||UBRender.corridor(this);
    if(background&&d.renderPass&&layer===this.layer)for(const {surface,detail,coverage} of layer.rearCasters.values()){
      const cast={offset,coverage,casterOnly:true,matched:true};
      if(surface)d.draw(surface,cast);
      this.drawDetail(detail,cast,view);
    }
    const far=background?this.farThrough(layer,z):first-1;
    const solo=this.explore?.active,level=solo?this.fidelity??1:1;
    const fringe=solo?Math.min(view.horizon,U_JOURNEY.render.farLimit)*(.49+.51*level):view.horizon;
    const fringeStart=fringe-view.fade;
    const complete=Math.min(through,this.readyThrough(layer,z));
    // Preserve the contiguous near corridor on cold starts and frame stalls.
    // Once it is complete, the last terrain rows can lead the foliage queue.
    const terrainEnd=complete>=cell+4?through:complete;
    const weight=(h,w,part)=>{
      if(!h?.count||!w)return;
      d.draw(h,Math.abs(w)===1&&!part?opts:{offset,coverage:w,...part});
    };
    // Promote ground independently of the foliage queue. Both resolutions
    // own the same edge rows. Keep every row enclosing a hollow together.
    withRoute(layer.route,()=>{
      let end=first;
      while(end<=terrainEnd&&layer.cells.has(end))end++;
      if(background&&far>=end)while(end>first&&!uTrailSafeSeam(end))end--;
      for(let i=first;i<end;){
        let after=i+1;
        while(after<end&&!uTrailSafeSeam(after))after++;
        const distance=(after-.5)*SCENE_CHUNK-eye;
        const dense=background?1-smooth(view.groundIn,view.groundOut,distance):1;
        for(;i<after;i++){
          const low=layer.distant.get(i);
          if(low&&dense<1){
            weight(layer.cells.get(i),dense,{matched:true});
            weight(low,dense-1,{matched:true});
          }else d.draw(layer.cells.get(i),opts);
        }
      }
      for(let i=end;i<=far;i++){
        const distance=(i+.5)*SCENE_CHUNK-eye;
        weight(layer.distant.get(i),1-smooth(fringeStart,fringe,distance));
      }
    });
    const limit=background?Math.max(far,complete):complete;
    for(let i=first;i<=limit;i++){
      const high=i<=complete&&layer.details.get(i),low=background&&layer.proxies.get(i);
      if(!high&&!low)continue;
      const distance=(i+.5)*SCENE_CHUNK-eye;
      // Extra sections stay out of sight until the continuous fade catches
      // them. Near and distant trees share complementary coverage.
      const close=background?1-smooth(view.treesIn*(.64+.36*level),view.treesOut*(.72+.28*level),distance):1;
      const blend=high&&close>0?close*this.appearance(high,SCENERY_APPEAR):0;
      if(low&&blend<1){
        const distant=this.appearance(low,BACKGROUND_APPEAR)*(1-smooth(fringeStart,fringe,distance));
        weight(low,(blend-1)*distant*vista);
      }
      if(blend*vista>0)this.drawDetail(high,blend*vista===1?opts:{offset,coverage:blend*vista},view);
      const shadow=!d.renderPass&&layer.groundShadows.get(i);
      if(shadow&&background&&blend>0){
        const alpha=blend*(1-smooth(view.shadeIn??(software?44:68),view.shadeOut??(software?75:104),distance));
        if(alpha>0)d.draw(shadow,{offset,shadow:true,opacity:(.38+.14*opening)*alpha*vista});
      }
    }
    if(!background)return;
    for(const [k,h] of layer.valley){
      const ridge=1-smooth(fringe-3,fringe+106,(k+.5)*VALLEY_SECTION-eye);
      if(!ridge)continue;
      const amount=this.appearance(h,BACKGROUND_APPEAR)*vista;
      if(amount===1||!h.forestStart)weight(h,ridge);
      else{
        weight(h,ridge,{count:h.forestStart});
        weight(h,ridge*amount,{from:h.forestStart});
      }
    }
  }
  draw(_context,w,h,s,dt,menu=false,drop=null,preview=null,distance=0,weather=null,rivals=[],ghost=null){
    if(!this.layer)return;
    const layer=this.layer,offset=layer.offset,previous=layer.last;
    this.clock+=dt;this.sceneClock=(this.sceneClock??0)+dt;this.visualTransition=false;
    const flight=this.flight;
    if(!flight&&drop)this.prepareLower(drop);
    else if(!flight){
      this.updateCamera(s,dt);this.streamAround(layer,s.z,false,menu?0:s.speed);
      if(preview)this.prepareLower(preview,preview.mouth.z-s.z);else if(this.lower)this.discardLower();
    }
    const light=weather??trailAtmosphere(0,distance,layer.route.seed,false,menu,this.reducedMotion);
    const ocean=light.marine?.[0]??0;
    const direct=light.world?.direct??1,softness=light.world?.softness??0;
    const wet=light.rain*(light.world?1:1-ocean),shade=light.opening*light.light*direct;
    const aspect=w/Math.max(1,h);
    const camera=flight?flight.pose:drop?this.dropPose(drop,aspect):this.outsidePose(layer,s.z,s.x,s.hop,aspect,menu);
    // Both positions track the moving ball. Ease off its shoulder without
    // delaying the start, stepping the simulation twice or moving a trial.
    if(this.departing&&!flight&&!menu){
      if(this.reducedMotion||drop||this.clock>=.62)this.departing=false;
      else{
        const launch=this.outsidePose(layer,s.z,s.x,s.hop,aspect,true);
        const blend=1-smooth(0,.62,this.clock);
        for(const key of ['eye','target'])for(let i=0;i<3;i++)
          camera[key][i]+=(launch[key][i]-camera[key][i])*blend;
        camera.fov+=(launch.fov-camera.fov)*blend;
      }
    }
    if(!flight&&!menu&&this.explore?.active)this.explore.camera.adjust(this,camera,s,drop,dt,aspect);
    const observer=flight?{...s,z:flight.station}:s;
    const showBall=(flight?flight.showBall:!menu||!this.editing)&&!camera.hideBall;
    // Only the timber neck blocks sky light. Lower forest is outside again,
    // with daylight recovering continuously as the actual camera clears it.
    const dip=drop?drop.center[1]-BALL_RADIUS-camera.eye[1]:0;
    const inside=drop ? .70*smooth(-.20,2.6,dip)*(1-smooth(4.0,6.1,dip)):0;
    const device=this.device;
    // Camera projection never shrinks the view on landing. The wooden shaft
    // physically occludes the surrounding upper terrain as the camera drops.
    const lowerView=drop&&this.lower&&dip>2.25;
    const grove=lowerView?this.lower:layer;
    if(light.world&&typeof UHabitatFX!=='undefined')UHabitatFX.emissive(this,observer,light);
    const seaGrade=flight&&layer.route.biome?
      uCoastRatio(biomeField(layer.route,s.z))*(layer.route.pitch+layer.route.step/layer.route.period):0;
    const fx=flight?(flight.previewing?null:flight.course.explore?.fx):this.explore?.active?this.explore.fx:null;
    if(fx&&!menu)fx.shade(light,camera,!drop&&s.hop<.15);
    device.begin(w,h,{eye:camera.eye,target:camera.target,fov:camera.fov,bank:camera.bank,near:flight?.036:.09,seaGrade,
      ball:camera.ball,lead:!menu&&!flight?(layer.view?.lead??0):undefined,riding:!menu&&!flight&&dt>0,
      far:1140,rain:wet,time:this.reducedMotion?0:this.clock,sun:light.keyDir||this.sun,inside,opening:light.opening,clouds:light.clouds,grove,weather:light});
    if(menu&&device.cam){
      // Project the sphere's apparent centre, including the slight perspective
      // shift at the edge of a wide view. The label stays attached on resize.
      const cam=device.cam;
      const along=basis=>camera.ball.reduce((sum,v,i)=>sum+(v-cam.eye[i])*basis[i],0);
      const d=along(cam.f);
      this.ballColumn=.5+.5*cam.fx*along(cam.right)*d/(d*d-BALL_RADIUS*BALL_RADIUS);
    }
    if(layer.arch){
      if(camera.eye[2]>layer.arch.until)this.releaseArch(layer);
      else for(const h of layer.arch.handles)device.draw(h,{offset:layer.arch.offset,...h.shaftRange});
    }
    if(drop&&!flight&&dip>.65){
      // Stay inside the actual cut. Once below its lip, terrain, tree bases
      // and the underside of the previous road would cover the landing.
      this.forShaft(layer,drop.mouth,h=>device.draw(h,{offset,...h.shaftRange}));
    }else this.drawLayer(layer,{z:s.z,opening:shade});
    if(this.lower)this.drawLayer(this.lower,{opening:shade,background:!!lowerView,through:lowerView?Infinity:1,
      vista:drop?smooth(1.7,5.35,dip):1});
    if(drop){if(!flight&&!this.reducedMotion)this.shaftContactBits(drop);if(showBall&&!device.renderPass)this.drawLowerShadow(drop);}
    const roll=[drop?drop.rot:s.rot,camera.heading,-.24-s.x*.025];
    this.visibleBasins=0;this.nextBasin=null;
    if(!drop&&ocean<.65)this.drawBasins(layer,observer.z,light);
    else if(lowerView)withRoute(this.lower.route,()=>this.drawBasins(this.lower,8,light));
    if(!drop&&showBall&&!device.renderPass){
      const z=s.z,normalYaw=Math.atan(slopeX(z)),grade=-(altitude(z+.5)-altitude(z-.5));
      const shadowSize=(menu?.97:.91)+s.hop*.25+softness*.069;
      const sun=light.keyDir;
      const travel=sun?Math.min(1.55,(.28+s.hop)/Math.max(.25,sun[1])):0;
      const dz=sun?-travel*(Math.sin(normalYaw)*sun[0]+Math.cos(normalYaw)*sun[2]):0;
      const dx=sun?-travel*(Math.cos(normalYaw)*sun[0]-Math.sin(normalYaw)*sun[2]):0;
      const shadowPoint=sun?uDetailTread(z+dz,s.x+dx,.044):uPoint(z,s.x,uTreadHeight(z,s.x)+.051);
      this.drawProxy(shadowPoint,offset,grade,normalYaw,shadowSize,(menu?.83:.78)*(.52+.48*direct)/(1+s.hop*1.65));
    }
    if(!drop&&(wet>.015||layer.rain))UHabitatFX.rain(this,light,wet);
    if(light.world&&!drop&&typeof uWorldAmbient==='function')uWorldAmbient(this,observer,light);
    if(!drop&&!menu){
      if(fx)fx.draw(device,s.z,flight?.replay?flight.time:flight?.course.explore.time??this.explore?.time??0,flight);
      if(light.eventSky)UPhenomena.veil(this,light,s.z);
    }
    if(this.reducedMotion)this.clearBits();else this.drawBits(dt);
    if(!drop)for(const rival of rivals){
      const lift=clamp(rival.hop||0,0,3);
      device.draw(this.stockBall,{offset:move3(uPoint(rival.z,rival.x,uTreadHeight(rival.z,rival.x)+BALL_RADIUS+lift),offset),
        rotation:[rival.rot??rival.z/BALL_RADIUS,Math.atan(slopeX(rival.z)),-.24],tint:rival.color,opacity:.85,scale:[.88,.88,.88]});
    }
    if(ghost&&this.pacer&&!drop){
      const {z,x,hop,alpha,rot}=ghost,y=uTreadHeight(z,x);
      device.draw(this.pacer,{offset:move3(uPoint(z,x,y+.60+hop),offset),
        rotation:[rot,Math.atan(slopeX(z)),-.24],opacity:alpha});
    }
    if(ocean>.017&&typeof uUnderwaterShoal==='function'){
      if(!this.reefShoal)this.reefShoal=device.upload(uUnderwaterShoal());
      if(!drop){
        const epoch=Math.floor(observer.z/44),motion=this.reducedMotion?0:this.clock;
        // Include the second school ahead before it enters the 86 m fade,
        // including the forward/back sway of its four-metre swim arc.
        for(let i=flight?-2:0;i<=2;i++){
          const cell=epoch+i,phase=cell*2.39+layer.route.seed%101;
          const z=cell*44+24+4.9*Math.sin(phase+motion*.32);
          const x=(cell%2===0?-.92:1.04)*(5.1+3.1*Math.sin(phase*.83+motion*.30));
          const y=1.94+2.01*Math.sin(phase*.72)**2+.29*Math.sin(phase+motion*.71);
          const flee=!flight&&!this.reducedMotion&&layer.route.expedition?
            U_JOURNEY.regions[13].surface.life*(1-smooth(5,1.94*U_JOURNEY.interaction.shyRadius,Math.hypot(z-s.z,x-s.x))):0;
          const here=uPoint(z,x+flee*(x>s.x?4.7:-4.7),y+flee*1.25);
          const part=(typeof biomeId==='function'&&layer.route.biome)?biomeId(layer.route,z):0;
          const alpha=flight?ocean*(1-smooth(67,83,Math.abs(z-observer.z))):ocean*smooth(4.5,9.3,z-s.z)*(1-smooth(68,86,z-s.z));
          if(part===BIOME_UNDERWATER&&alpha>.009)device.draw(this.reefShoal,{
            offset:move3(here,offset),rotation:[0,1.11*Math.sin(phase*.4+motion*.17)+.49+flee*(x>s.x?.61:-.61),.38*flee],opacity:alpha});
        }
      }
    }else if(this.reefShoal){device.dispose(this.reefShoal);this.reefShoal=null;}
    if(showBall)device.draw(this.ball,{offset:camera.ball,rotation:roll,sphere:BALL_RADIUS,
      tint:fx&&!device.renderPass?fx.ink.slice(0,3).map(a=>bm(1,a,fx.dirt*.21)):undefined});
    device.end();
    if(!flight&&!menu&&!drop&&(!preview||this.lower?.last||this.lower?.waitingRamp)&&dt>0&&layer.last&&previous===layer.last)
      this.prepareAhead(layer,s.z,s.speed*dt);
    this.lastCamera=camera;
  }
}
globalThis.SpatialCourse=SpatialCourse;
