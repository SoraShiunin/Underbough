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
      const parts=["const UNDERBOUGH_WASM='",UNDERBOUGH_WASM,"';\n",
        'globalThis.UNDERBOUGH_PASSAGE=',JSON.stringify(globalThis.UNDERBOUGH_PASSAGE??null),';\n'];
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
    worker.onmessage=({data})=>{
      if(data.key==='ramp'){
        if(this.ramp?.serial===data.serial)this.ramp.result=data.result;
        return;
      }
      this.busy--;
      const job=this.jobs.get(data.key);
      if(job?.serial===data.serial)job.result=data.result;
    };
    worker.onerror=e=>{e.preventDefault();this.stop()};
    worker.onmessageerror=()=>this.stop();
  }
  stop(){
    this.worker.terminate();this.jobs.clear();this.ramp=null;
    this.course.staging=null;
  }
  release(layer){
    if(this.layer===layer){this.layer=null;this.jobs.clear()}
    if(this.ramp?.parent===layer.route)this.discardRamp();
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
  hasRamp(parent,i){
    const job=this.ramp,p=parent.biome;
    return job?.parent===parent&&job.i===i&&job.plan===p&&job.rev===p?.rev&&job.first===p?.epochs[0];
  }
  discardRamp(){
    const job=this.ramp;
    this.ramp=null;
    // A slow device may need the normal synchronous catch path. Do not
    // finish a second copy of the landing area in the background.
    if(job&&!job.result)this.worker.postMessage({kind:'discard',serial:job.serial});
  }
  prepareRamp(drop){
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
  ahead(layer,z){
    const c=this.course,d=c.device,r=layer.route;
    if(layer!==c.layer||!d.renderPass||d.lost||!layer.last||!r.expedition)return;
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
      this.jobs.set(key,{serial,i,result:null});
      this.worker.postMessage({...this.recipe(r),kind,i,key,serial});
      this.busy++;
    };
    try{
      if(start*SCENE_CHUNK<=r.limit)ask('detail',start);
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
    let rampSerial=0;
    globalThis.onmessage=({data:a})=>{
      if(a.kind==='discard'){
        if(rampSerial===a.serial)rampSerial=0;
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
          for(const group of [layer.cells,layer.details,layer.distant,layer.proxies,layer.valley])
            for(const h of group.values())move(h);
          for(const e of layer.landmarks.values()){
            e.q=null;move(e.handle);if(e.veil)move(e.veil);
          }
          layer.route=null;
          postMessage({serial:a.serial,key:a.key,result:layer},transfer);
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
