// A local worker prepares two detailed cells, one landmark and, only
// when approaching a hollow, the landing area that will be needed below.
// A result contains only CPU data. The usual stream owns visibility, upload,
// fading and retirement and never waits on the worker or on a GPU fence.
class UStage {
  static open(course){
    if(!course.device.renderPass||typeof Worker==='undefined'||typeof document==='undefined'||
       (navigator.hardwareConcurrency||2)<2)return null;
    const scripts=document.querySelectorAll('script[data-ub-stage]');
    if(!scripts.length)return null;
    let url;
    try{
      const parts=["const UNDERBOUGH_WASM='",UNDERBOUGH_WASM,"';\n"];
      for(const script of scripts)parts.push(script.textContent,'\n;\n');
      parts.push('UStage.serve();');
      url=URL.createObjectURL(new Blob(parts,{type:'text/javascript'}));
      return new UStage(course,new Worker(url,{name:'Underbough scenery'}));
    }catch{return null}
    finally{if(url)URL.revokeObjectURL(url)}
  }
  constructor(course,worker){
    this.course=course;this.worker=worker;
    this.jobs=new Map();this.serial=0;this.busy=0;
    this.shapes=new Map();this.repairs=new Map();
    worker.onmessage=({data})=>{
      if(data.key==='shape'){
        const request=this.inFlightShape;
        this.inFlightShape=null;
        if(!this.active())return;
        if(request?.serial===data.serial&&request.cache===this.shapeCache&&!request.cache.has(request.key))
          request.cache.set(request.key,this.course.device.attach(data.result));
        this.sendShape();
        return;
      }
      if(data.key==='repair'){
        const job=this.repairs.get(data.serial);
        if(job&&this.active()){job.result=data.result;job.layer.last=null}
        return;
      }
      if(data.key!=='ramp')this.busy--;
      if(!this.active())return;
      if(data.key==='ramp'){
        const job=this.ramp;
        if(job?.serial===data.serial){
          if(this.hasRamp(job.parent,job.i))job.result=data.result;
          else this.ramp=null;
        }
        return;
      }
      const job=this.jobs.get(data.key);
      if(job?.serial===data.serial)job.result=data.result;
    };
    worker.onerror=e=>{e.preventDefault();this.stop()};
    worker.onmessageerror=()=>this.stop();
  }
  stop(){
    this.worker.terminate();this.jobs.clear();this.repairs.clear();this.ramp=null;
    this.resetShapes();this.inFlightShape=null;
    if(this.course.staging===this)this.course.staging=null;
  }
  // A prototype is shared by every placement in a biome. Transfer one
  // at a time so primary trail cells can move ahead of the next recipe.
  resetShapes(){
    this.shapes.clear();this.shapeCache=null;
  }
  shape(cache,key,name,garden){
    if(this.shapeCache!==cache){this.shapes.clear();this.shapeCache=cache}
    if(cache.has(key)||this.inFlightShape?.cache===cache&&this.inFlightShape.key===key)return;
    this.shapes.set(key,{cache,key,name,garden});this.sendShape();
  }
  sendShape(){
    if(this.inFlightShape)return;
    for(const [key,job] of this.shapes){
      this.shapes.delete(key);
      if(job.cache.has(key))continue;
      this.inFlightShape=job;
      const serial=job.serial=++this.serial;
      try{this.worker.postMessage({serial,key:'shape',kind:'shape',name:job.name,garden:job.garden})}
      catch{this.stop()}
      return;
    }
  }
  active(){
    const d=this.course.device;
    // A lost context can return. A permanent fallback cannot use packed
    // worker meshes, so retire the worker along with the old render pass.
    if(d.lost){this.jobs.clear();this.repairs.clear();this.resetShapes();this.discardRamp();return false}
    if(!d.renderPass){this.stop();return false}
    return true;
  }
  release(layer){
    if(this.layer===layer){this.layer=null;this.jobs.clear()}
    if(layer===this.course.layer&&this.ramp?.parent===layer.route)this.discardRamp();
    this.cancelRepair(layer);
  }
  // The host has verified the title seed and the full biome rotation.
  // Jobs already in flight are valid for the fresh ride's equivalent plan.
  reuse(layer){
    if(layer!==this.layer)return;
    const r=layer.route,p=r.biome;
    this.plan=p;this.rev=p.rev;this.first=p.epochs[0];this.offset=r.biomeOffset;
  }
  matches(layer){
    if(layer!==this.layer||!this.course.device.renderPass||this.course.device.lost)return false;
    const r=layer.route,p=r.biome;
    return this.plan===p&&this.rev===p?.rev&&this.first===p?.epochs[0]&&
      this.offset===r.biomeOffset&&this.limit===r.limit&&this.window===r.window;
  }
  pendingDetail(layer,i){
    if(!this.matches(layer))return false;
    const job=this.jobs.get(i);
    if(!job||job.result||job.deferred>=2)return false;
    // Count opportunities to do other work, never wall-clock waits. If a
    // worker stalls, the regular sliced builder takes over on the third.
    job.deferred++;
    return true;
  }
  take(layer,kind,i){
    if(!this.matches(layer))return null;
    const key=kind==='site'?'site':i,job=this.jobs.get(key);
    if(!job||job.i!==i)return null;
    // A missed deadline takes the synchronous path immediately. Late
    // transfers have no GL handles and are discarded by the serial check.
    this.jobs.delete(key);
    return job.result;
  }
  recipe(r){
    const c=this.course,p=r.biome;
    return {seed:r.seed,depth:r.depth,limit:r.limit,edition:r.edition,window:r.window,
      offset:r.biomeOffset??0,epochs:p?.epochs??[{start:0,order:r.menuOrder??[0]}],rev:p?.rev??0,
      trailheadArt:r.trailheadArt,passageArt:r.passageArt,
      bark:uPassageBark,slate:uSinkSlate,small:c.worldCoarse,garden:!!c.device.textures?.garden};
  }
  // A new unlock can replace a full corridor that is already lit and
  // on screen. Prepare those exact rows as one transaction, interleaved
  // with the ordinary foreground requests. No GPU objects cross threads.
  beginRepair(layer,p,z){
    const c=this.course,r=layer.route;
    if(!r.expedition||c.flight||!this.active())return;
    const rows=p.todo.map(({kind,i})=>({kind,i,detail:kind==='near'&&layer.details.has(i)}));
    const lo=Math.max(0,Math.floor((z-90)/ROUTE_SECTION));
    const hi=Math.floor((z+(layer.view||UBRender.corridor(c)).siteAhead)/ROUTE_SECTION);
    const holds=new Set();
    for(let i=lo;i<=hi;i++){
      const q=UTraverse.section(r,i);
      if(layer.landmarks?.get(i)?.q===q||!q.site&&!q.split)continue;
      holds.add(i);rows.push({kind:'site',i});
    }
    if(!rows.length)return;
    const serial=++this.serial;
    p.holds=holds;p.job={layer,serial,z,rev:r.biome.rev,clock:c.sceneClock??0};
    this.repairs.set(serial,p.job);
    try{this.worker.postMessage({...this.recipe(r),kind:'repair',key:'repair',serial,rows})}
    catch{this.stop()}
  }
  pendingRepair(layer,z){
    const job=layer.biomeRepair?.job;
    // The change starts at least 224 m ahead. Fall back well before it
    // becomes playable even when a worker disappears without an error.
    return !!job&&this.repairs.has(job.serial)&&!job.result&&job.rev===layer.route.biome?.rev&&
      z-job.z<96&&(this.course.sceneClock??0)-job.clock<4&&this.active();
  }
  cancelRepair(layer){
    const job=layer.biomeRepair?.job;
    if(job&&this.repairs.delete(job.serial)&&!job.result){
      try{this.worker.postMessage({kind:'discard',serial:job.serial})}catch{this.stop()}
    }
  }
  takeRepair(layer){
    const job=layer.biomeRepair.job,ready=job.result;
    if(!ready||job.rev!==layer.route.biome?.rev||!this.repairs.delete(job.serial)||!this.active())return null;
    ready.route=layer.route;ready.offset=layer.offset;
    return this.attachLayer(ready);
  }
  hasRamp(parent,i){
    const job=this.ramp,p=parent.biome;
    return job?.parent===parent&&job.i===i&&job.plan===p&&job.rev===p?.rev&&job.first===p?.epochs[0];
  }
  pendingRamp(drop){
    return this.hasRamp(drop.upper,drop.mouth.i)&&!this.ramp.result&&
      this.ramp.seed===drop.lower.seed&&this.active();
  }
  discardRamp(){
    const job=this.ramp;
    this.ramp=null;
    // A slow device may need the normal synchronous catch path. Do not
    // finish a second copy of the landing area in the background.
    if(job&&!job.result)this.worker.postMessage({kind:'discard',serial:job.serial});
  }
  prepareRamp(drop){
    if(!this.active())return;
    const {upper:parent,lower,mouth}=drop,serial=++this.serial,plan=lower.biome;
    this.ramp={serial,parent,i:mouth.i,seed:lower.seed,plan,rev:plan?.rev,first:plan?.epochs[0]};
    try{this.worker.postMessage({...this.recipe(lower),serial,kind:'ramp',key:'ramp'})}
    catch{this.stop()}
  }
  takeRamp(drop){
    const c=this.course,d=c.device,job=this.ramp,layer=job?.result,r=drop.lower;
    const base=UBRender.corridor(c);
    const match=layer&&d.renderPass&&!d.lost&&this.hasRamp(drop.upper,drop.mouth.i)&&job.seed===r.seed&&
      layer.groundFront===base.ground&&layer.detailFront===base.detail&&
      layer.farFront===base.far&&layer.valleyFront===base.valley;
    this.discardRamp();
    if(!match)return null;
    layer.route=r;layer.offset=drop.below;layer.viewClock=c.sceneClock;
    return this.attachLayer(layer);
  }
  attachLayer(layer){
    const c=this.course,d=c.device,r=layer.route;
    // Transfer ownership only at the normal preview threshold. GPU buffers
    // stay lazy. In particular a missed hole never uploads its entire valley.
    for(const group of [layer.cells,layer.details,layer.distant,layer.proxies,layer.valley]){
      for(const h of group.values()){
        d.attach(h);
        if(h.readyClock!=null)h.readyClock=c.sceneClock;
      }
    }
    for(const [k,e] of layer.landmarks){
      e.q=UTraverse.section(r,k);d.attach(e.handle);if(e.veil)d.attach(e.veil);
    }
    return layer;
  }
  ahead(layer,z,allowCurrent=true){
    const c=this.course,r=layer.route;
    if(layer!==c.layer||!this.active()||!layer.last||!r.expedition)return;
    const p=r.biome;
    if(!this.matches(layer)){
      this.jobs.clear();
      this.layer=layer;this.plan=p;this.rev=p?.rev;this.first=p?.epochs[0];
      this.offset=r.biomeOffset;this.limit=r.limit;this.window=r.window;
    }
    const start=layer.detailFront+1+(layer.prepared?1:0),end=start+1;
    const site=layer.siteEnd+1;
    for(const [key,job] of this.jobs){
      if(key==='site'?job.i!==site:key<start||key>end)this.jobs.delete(key);
    }
    // Nothing to enqueue while the same three results are pending.
    if(this.jobs.size===3||this.busy>=3)return;
    const ask=(kind,i)=>{
      const key=kind==='site'?'site':i;
      if(this.busy>=3||this.jobs.has(key))return;
      const serial=++this.serial;
      this.jobs.set(key,{serial,i,result:null,deferred:0});
      this.worker.postMessage({...this.recipe(r),kind,i,key,serial});
      this.busy++;
    };
    try{
      if((allowCurrent||layer.prepared)&&start*SCENE_CHUNK<=r.limit)ask('detail',start);
      if(end*SCENE_CHUNK<=r.limit)ask('detail',end);
      if(Number.isFinite(site)&&!this.jobs.has('site')&&site*ROUTE_SECTION-z-layer.view.siteAhead<=72){
        const q=UTraverse.section(r,site);
        if(q.site||q.split)ask('site',site);
      }
    }catch{this.stop()}
  }
  static serve(){
    // Same Blood module, workshop recipes and generators, with independent
    // random streams and Wasm scratch memory. The worker has no GL context.
    const build=Object.create(SpatialCourse.prototype);
    build.device={mode:'webgl2',renderPass:true,textures:{},
      upload:(mesh,section)=>UDevice.describe(mesh,section,false,true)};
    const repairs=new Set();
    let rampSerial=0;
    globalThis.onmessage=({data:a})=>{
      if(a.kind==='discard'){
        if(rampSerial===a.serial)rampSerial=0;
        repairs.delete(a.serial);
        return;
      }
      if(a.kind==='shape'){
        const h=build.device.upload(UWild.meshFor(a.name,2,a.garden),'instance');
        const transfer=[];
        for(const view of [h.data,h.index,h.shade,h.groups])if(view)transfer.push(view.buffer);
        postMessage({serial:a.serial,key:a.key,result:h},transfer);
        return;
      }
      const r=makeRoute(a.seed,a.depth,a.limit,a.edition);
      if(a.epochs)r.biome=Object.assign(Object.create(BiomePlan.prototype),
        {seed:a.seed,rev:a.rev,epochs:a.epochs,samples:new Map()});
      r.biomeOffset=a.offset;r.trailheadArt=a.trailheadArt;r.passageArt=a.passageArt;
      uPassageBark=a.bark;uSinkSlate=a.slate;
      UTraverse.enable(r);setRoute(r);refreshContacts(r,a.window*ROUTE_SECTION);
      build.worldCoarse=a.small;build.device.textures.garden=a.garden;
      const transfer=[];
      const move=h=>{
        for(const view of [h.data,h.index,h.shade,h.groups])if(view)transfer.push(view.buffer);
        return h;
      };
      const sendLayer=layer=>{
        for(const group of [layer.cells,layer.details,layer.distant,layer.proxies,layer.valley])
          for(const h of group.values())move(h);
        for(const e of layer.landmarks.values()){
          e.q=null;move(e.handle);if(e.veil)move(e.veil);
        }
        layer.route=null;
        postMessage({serial:a.serial,key:a.key,result:layer},transfer);
      };
      if(a.kind==='repair'){
        const layer=build.newLayer(r);
        layer.landmarks=new Map();
        let cursor=0;
        repairs.add(a.serial);
        const step=()=>{
          if(!repairs.has(a.serial))return;
          build.sceneClock=0;
          withRoute(r,()=>{
            for(let n=0;n<2&&cursor<a.rows.length;n++){
              const {kind,i,detail}=a.rows[cursor++];
              if(kind==='near'){
                build.addSurface(layer,i);
                if(detail)build.prepareDetail(layer,i,true);
                break;
              }
              if(kind==='site'){
                const {mesh,veil}=USites.build(UTraverse.section(r,i),false,a.small,a.garden);
                layer.landmarks.set(i,{q:null,handle:build.device.upload(mesh,true),
                  veil:veil&&build.device.upload(veil,true)});
                break;
              }
              build.addBackdrop(layer,i,kind==='vale');
            }
          });
          if(cursor<a.rows.length){setTimeout(step,0);return}
          repairs.delete(a.serial);sendLayer(layer);
        };
        step();return;
      }
      let result;
      if(a.kind==='ramp'){
        rampSerial=a.serial;
        const layer=build.newLayer(r);
        // Yield between the normal bounded warming steps for in-flight
        // foreground requests. Only one catch ramp can be in flight.
        const warm=()=>{
          if(a.serial!==rampSerial)return;
          build.sceneClock=0;
          build.streamAround(layer,8,true);
          if(!layer.last){setTimeout(warm,0);return}
          sendLayer(layer);
        };
        warm();return;
      }
      if(a.kind==='site'){
        const {mesh,veil}=USites.build(UTraverse.section(r,a.i),false,a.small,a.garden);
        result={handle:move(build.device.upload(mesh,true)),veil:veil&&move(build.device.upload(veil,true))};
      }else{
        const steps=build.detailSteps(r,a.i);
        let step;
        do{step=steps.next()}while(!step.done);
        result=step.value;move(result.detail);
      }
      postMessage({serial:a.serial,key:a.key,result},transfer);
    };
  }
}
