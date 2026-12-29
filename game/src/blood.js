// The only browser entry into the simulation. One compiled module per page,
// disjoint state for each rider. The same bytes run in the test harness.
// Short lived data is copied out before the next call uses its scratch space.
const UBlood=(()=>{
  'use strict';
  function compile(bytes){
    const module=new WebAssembly.Module(bytes);
    const imports=WebAssembly.Module.imports(module);
    if(imports.length)throw Error('Unexpected Blood imports: '+imports.map(e=>e.module+'.'+e.name).join(', '));
    return module;
  }
  function create(module){
    const e=new WebAssembly.Instance(module,{}).exports;
    e.__wasm_call_ctors?.();
    for(const name of ['blood_alloc','blood_free','ub_start','ub_race','ub_contact','ub_signals','ub_steer','ub_corridor','ub_lookahead','ub_view','ub_pack','ub_draws','ub_graph','ub_project','ub_watershed']){
      if(typeof e[name]!=='function')throw Error('Missing Underbough engine export '+name);
    }
    const check=status=>{if(status<0)throw RangeError('Rejected Underbough state ('+status+')');return status};
    function block(count){
      if(!Number.isSafeInteger(count)||count<=0||count>65536)throw RangeError('Invalid Blood block size');
      const bytes=count*8;
      let ptr=e.blood_alloc(bytes,16)>>>0,view,raw;
      if(!ptr||(ptr&7)||ptr+bytes>e.memory.buffer.byteLength)throw RangeError('Blood allocation failed');
      return {
        get p(){if(!ptr)throw Error('Disposed Blood block');return ptr},
        n:count,
        view(){
          if(!ptr)throw Error('Disposed Blood block');
          if(!view||view.buffer!==e.memory.buffer)view=new Float64Array(e.memory.buffer,ptr,count);
          return view;
        },
        bytes(){
          if(!ptr)throw Error('Disposed Blood block');
          if(!raw||raw.buffer!==e.memory.buffer)raw=new Uint8Array(e.memory.buffer,ptr,bytes);
          return raw;
        },
        dispose(){if(ptr)e.blood_free(ptr,bytes);ptr=0;view=raw=undefined}
      };
    }
    class Rider {
      constructor(explore=false){
        this.slot=block(24);
        this.explore=explore;
        this.reset();
      }
      start_segment(z,x,vx,speed,limit,rot){
        const s=this.slot;
        check(e.ub_start(s.p,s.n,+this.explore,z,x,vx,speed,limit,rot));
      }
      reset(){this.start_segment(0,0,0,this.explore?8:17,0,0)}
      step(dt,axis,gas){const s=this.slot;check(e.ub_race(s.p,s.n,dt,axis,gas))}
      event(kind){
        const s=this.slot;
        check(e.ub_contact(s.p,s.n,kind,1,0,0));
      }
      take_signals(){const s=this.slot;return check(e.ub_signals(s.p,s.n))}
      get(k){return k>=0&&k<=10&&k!==4&&k!==7?this.slot.view()[k]:0}
      copy(out){
        const a=this.slot.view();
        out.z=a[0];out.x=a[1];out.speed=a[2];out.hop=a[3];out.time=a[5];out.rot=a[9];out.vx=a[10];
      }
      dispose(){this.slot.dispose()}
    }
    let ascii;
    function stamp(text){
      if(text.length>32768)throw RangeError('Oversized game identifier');
      const u=ascii??=block(4096),a=u.bytes();
      for(let i=0;i<text.length;i++){
        const n=text.charCodeAt(i);
        if(n>127)throw Error('Invalid game identifier');
        a[i]=n;
      }
      return e.ub_stamp(u.p,text.length)>>>0;
    }
    const coarse=typeof matchMedia==='function'&&matchMedia('(pointer:coarse)').matches;
    const nav=globalThis.navigator;
    const tier=e.ub_display_tier(+coarse,nav?.hardwareConcurrency||0,nav?.deviceMemory||0);
    return {e,module,block,check,Rider,stamp,quality:block(5),tier,small:coarse||tier===2};
  }
  // Synchronous compilation is intentional. Procedural assets request a
  // seeded course as soon as the route script loads, before UI construction.
  // Both the page and the scenery worker decode this image. Older WebViews
  // fill a preallocated array to avoid a callback per byte.
  let bytes;
  if(typeof Uint8Array.fromBase64==='function')bytes=Uint8Array.fromBase64(UNDERBOUGH_WASM);
  else{
    const raw=atob(UNDERBOUGH_WASM);
    bytes=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i);
  }
  return Object.assign(create(compile(bytes)),{create,compile});
})();

// Synchronous graphics ABI. No JS references are stored in the Wasm heap.
// Temporary streams grow geometrically and are shared by all mesh uploads.
// Every view is reacquired after a potential memory.grow.
const UBRender=(()=>{
  'use strict';
  const {block,check,e}=UBlood;
  class Stream {
    constructor(Type){this.Type=Type;this.capacity=0;this.p=0}
    reserve(n){
      if(!Number.isSafeInteger(n)||n<0||n*this.Type.BYTES_PER_ELEMENT>64*1024*1024)throw RangeError('Bad draw stream length');
      this.n=n;
      if(this.p&&this.capacity>=n)return this;
      const cap=2**Math.ceil(Math.log2(Math.max(32,n))),bytes=cap*this.Type.BYTES_PER_ELEMENT;
      const p=e.blood_alloc(bytes,16)>>>0;
      if(!p||p+bytes>e.memory.buffer.byteLength)throw RangeError('Draw buffer allocation failed');
      if(this.p)e.blood_free(this.p,this.capacity*this.Type.BYTES_PER_ELEMENT);
      this.p=p;this.capacity=cap;this.data=null;
      return this;
    }
    view(){
      if(!this.data||this.data.buffer!==e.memory.buffer||this.data.length!==this.n)this.data=new this.Type(e.memory.buffer,this.p,this.n);
      return this.data;
    }
    set(a){this.reserve(a?.length??0);if(a)this.view().set(a);return this}
  }
  const input=new Stream(Float32Array),shape=new Stream(Float32Array),shade=new Stream(Float32Array);
  const index=new Stream(Uint16Array),outIndex=new Stream(Uint16Array);
  const plan=new Stream(Float64Array),batch=new Stream(Int32Array);
  const view=block(69),model=block(41),project=block(12),light=block(90),meta=block(8),clips=block(34);
  const neutral=[0,0,0],white=[1,1,1];
  let active;
  function camera(w,h,c,res,farRes=0){
    const eye=c.eye||neutral,ball=c.ball;
    const a=view.view();
    a.set(eye,0);a.set(c.target||[0,0,1],3);
    a.set(Array.isArray(c.sun)||ArrayBuffer.isView(c.sun)?c.sun:[-.43,.80,.36],12);
    // ub_view replaces these input slots with the snapped centre and frame.
    const ride=Number.isFinite(c.lead)&&ball&&Number.isFinite(ball[0])&&Number.isFinite(ball[1])&&Number.isFinite(ball[2]);
    const lead=ride?Math.min(1,Math.max(0,c.lead)):0;
    if(ride){a[33]=ball[0];a[34]=ball[1];a[35]=ball[2]}
    a[36]=ride?1:0;a[37]=lead;a[68]=farRes;
    check(e.ub_view(view.p,view.n,w,h,c.bank||0,c.seaGrade||0,c.fov||1.02,c.near||.12,c.far||185,res||2048));
    const data=Array.from(a);
    const v=at=>data.slice(at,at+3);
    active={eye,lead,f:v(3),right:v(6),up:v(9),sun:v(12),fx:data[15],fy:data[16],
      near:data[17],far:data[18],sideRadius:data[19],topRadius:data[20],
      planes:[v(21),v(24),v(27),v(30)],gpuView:data};
    return active;
  }
  // An authored placement may be drawn from the ride camera or Freecam.
  function transform(handle,opts){
    const b=model.view(),s=opts.scale??1,offset=opts.offset||neutral;
    b.set(opts.rotation||neutral,0);
    if(typeof s==='number')b.fill(s,3,6);else b.set(s,3);
    b.set(offset,6);b.set(handle.center,9);b.set(handle.box||neutral,12);b[15]=handle.radius;
    check(e.ub_model(model.p,model.n));
    const matrices=new Float32Array(b.subarray(16,34));
    return {m:matrices.subarray(0,9),n:matrices.subarray(9),offset,center:Array.from(b.subarray(34,37)),
      box:opts.fixed&&handle.box?Array.from(b.subarray(37,40)):null,fixed:!!opts.fixed,radius:b[40],
      tint:opts.tint||white,alpha:Math.min(1,Math.max(0,opts.opacity??1))};
  }
  function projectObject(c,t,shadows,force=false){
    if(c!==active||force){
      const f=view.view();
      if(c.gpuView){f.set(c.gpuView);active=c}
      else{
        f.fill(0);f.set(c.eye);f.set(c.f,3);f.set(c.right||[1,0,0],6);f.set(c.up||[0,1,0],9);
        f.set(c.sun||[0,1,0],12);f[15]=c.fx??1;f[16]=c.fy??1;f[17]=c.near;f[18]=c.far??185;
        f[19]=c.sideRadius??Math.SQRT2;f[20]=c.topRadius??Math.SQRT2;
        for(let i=0;i<4;i++)if(c.planes)f.set(c.planes[i],21+3*i);
        active=null;
      }
    }
    const a=project.view();a.set(t.center);
    if(t.box)a.set(t.box,3);else a.fill(t.radius,3,6);
    a[6]=t.radius;
    const flags=check(e.ub_project(view.p,view.n,project.p,project.n,+!!t.box,shadows));
    t.nearest=a[11];t.sunTiles=flags&6;t.cast=!!t.sunTiles;t.farInside=!!(flags&8);
    return flags;
  }
  function inputBounds(size){
    shape.reserve(Math.ceil(input.n/(size*12))*6);
    check(e.ub_bounds(input.p,input.n,shape.p,shape.n,size));
    return shape.view().slice();
  }
  function bounds(data,size){input.set(data);return inputBounds(size)}
  function pack(h){
    if(h.shade)return;
    // Convert the builder's f64 coordinates directly into one reusable
    // Wasm f32 stream. Bounds, welding, draw flags and paint read it here.
    input.set(h.data);
    if(h.packetSize&&!h.groups)h.groups=inputBounds(h.packetSize);
    const len=input.n/12,restored=!!h.index;
    let used=len;
    if(restored)index.set(h.index);
    else if(!h.streaming&&len>=288&&len<=65535){
      index.reserve(len);
      used=check(e.ub_weld(input.p,input.n,index.p,index.n));
      if(used<len)h.index=index.view().slice();else index.reserve(0);
    }else index.reserve(0);
    shape.reserve(used*6);shade.reserve(used*6);
    const wide=check(e.ub_pack(input.p,input.n,index.p,index.n,shape.p,shape.n,shade.p,shade.n,
      meta.p,meta.n,h.floorCount||0,+restored));
    h.data=shape.view().slice();
    h.shade=wide?shade.view().slice():new Int16Array(shade.view());
    const flags=meta.view();
    h.materials=flags[0]|0;h.leafCount=flags[1];h.solidView=!!flags[2];h.solidLight=!!flags[3];
    h.scenery=!!flags[4];h.timber=!!flags[5];h.landCount=flags[6];h.panCount=flags[7];
  }
  function orb(radius){
    shape.reserve(4968);outIndex.reserve(4536);
    const count=check(e.ub_orb(shape.p,shape.n,outIndex.p,outIndex.n,radius));
    return {count,data:shape.view().slice(),index:outIndex.view().slice()};
  }
  function packets(h,offset,eye,c,frame,m,batch,far){
    const a=clips.view();
    for(let i=0;i<3;i++)a[i]=offset[i]-eye[i];
    if(m)a.set(m,3);
    if(h.box){a.set(h.center,12);a.set(h.box,15)}
    const sweep=frame&&!m&&c.gpuView;
    if(frame){
      for(let i=0;i<3;i++)for(let j=0;j<3;j++)a[18+3*i+j]=frame[i+3*j];
      if(sweep){
        if(c!==active){view.view().set(c.gpuView);active=c}
        for(let i=0;i<3;i++)a[27+i]=offset[i]-c.eye[i];
      }
    }else{
      for(let i=0;i<4;i++)a.set(c.planes[i],18+3*i);
      a.set(c.f,30);a[33]=c.near;
    }
    input.set(h.groups);outIndex.set(batch.ends);
    const total=check(e.ub_packets(clips.p,clips.n,input.p,input.n,outIndex.p,outIndex.n,h.count,h.packetSize,
      (frame?1:0)|(m?2:0)|(h.box?4:0)|(far?8:0),view.p,sweep?view.n:0));
    if(total&&total<h.count){
      const changed=clips.view();
      batch.first=changed[0];batch.last=changed[1];
      if(batch.last)batch.ends.set(outIndex.view());
    }
    return total;
  }
  // The tier floor is shared. Each layer owns its eased lighting and fade
  // distances. Copy out of the scratch block before a possible memory.grow.
  const corridors=[],ahead=block(21);
  function readCorridor(v,a){
    v.detail=a[0];v.ground=a[1];v.far=a[2];v.valley=a[3];
    v.treesIn=a[4];v.treesOut=a[5];v.groundIn=a[6];v.groundOut=a[7];
    v.cover=a[8];v.horizon=a[9];v.fade=a[10];v.siteIn=a[11];v.siteOut=a[12];
    v.siteAhead=a[13];v.modelEnd=a[14];v.modelScale=a[15];
    return v;
  }
  function corridor(course){
    const tier=course.device.mode==='software'?2:course.worldCoarse||UBlood.small?1:0;
    if(corridors[tier])return corridors[tier];
    check(e.ub_corridor(ahead.p,16,tier));
    return corridors[tier]=Object.freeze(readCorridor({tier},ahead.view()));
  }
  function lookahead(layer,base,z,speed,clock){
    const v=layer.view??={lead:0,nearExtra:0,farExtra:0},a=ahead.view();
    const dt=clock-(layer.viewClock??clock);layer.viewClock=clock;
    a[16]=v.lead;a[17]=v.nearExtra;a[18]=v.farExtra;
    const near=(Math.min(layer.detailFront-base.detail,layer.groundFront-base.ground)+1)*SCENE_CHUNK;
    const far=Math.min((layer.farFront-base.far+1)*SCENE_CHUNK,(layer.valleyFront-base.valley+1)*VALLEY_SECTION);
    check(e.ub_lookahead(ahead.p,ahead.n,base.tier,speed,dt,near-z,far-z));
    readCorridor(v,a);
    v.lead=a[16];v.nearExtra=a[17];v.farExtra=a[18];
    v.shadeIn=a[19];v.shadeOut=a[20];
    return v;
  }
  // Crown groups are immutable once a scenery cell is promoted. Only the
  // rear fade changes. Weak keys release the axes with the cell.
  const crownAxes=new WeakMap(),crowns=new Stream(Float64Array),canopyPixels=new Stream(Uint8Array);
  const trunks=new Stream(Float64Array),waterStamps=new Stream(Float64Array);
  const trunkPixels=new Stream(Uint8Array),canopyRGBA=new Stream(Uint8Array);
  let lastPacked;
  function canopy(layer,sx,sz,tx,tz,pixels,priorWater){
    const {data,ground,packed,floodTile}=pixels;
    const wet=floodTile[3]&&!priorWater;
    let n=0,wood=0,water=0;
    for(const group of layer.crowns.values()){
      n+=group.length*8;
      if(ground)wood+=(group.wood?.length??0)*9;
      if(wet)water+=(group.length+(group.wood?.length??0)+(group.wetFeet?.length??0)+(group.breakers?.length??0))*5;
    }
    // Reserve all streams before taking any views across memory growth.
    crowns.reserve(n);canopyPixels.reserve(data.length);canopyRGBA.reserve(packed.length);
    if(wood){trunks.reserve(wood);trunkPixels.reserve(data.length)}
    if(water)waterStamps.reserve(water);
    const stems=wood&&trunks.view(),stamps=water&&waterStamps.view();
    let ws=0,ts=0;
    function stamp(v,r,channel,weight){
      stamps[ws++]=v[0];stamps[ws++]=v[2];stamps[ws++]=r;stamps[ws++]=channel;stamps[ws++]=weight;
    }
    const rows=crowns.view();
    let at=0;
    for(const group of layer.crowns.values()){
      const weight=group.shadowWeight??1,len=group.length*8;
      if(wood&&group.wood)for(const t of group.wood){
        for(let j=0;j<3;j++){stems[ts+j]=t[0][j];stems[ts+3+j]=t[1][j]}
        stems[ts+6]=t[2];stems[ts+7]=t[3];stems[ts+8]=weight;ts+=9;
      }
      if(water){
        for(const v of group)stamp(v,Math.max(v[4],v[6])*1.13,3,weight);
        if(group.wood)for(const t of group.wood)stamp(t[0],1.29+t[2],2,weight);
        if(group.wetFeet)for(const t of group.wetFeet)stamp(t[0],1.21+t[1],2,weight);
        if(group.breakers)for(const t of group.breakers)stamp(t[0],t[1]*2.56,2,weight);
      }
      if(!group.length)continue;
      let axes=crownAxes.get(group);
      if(!axes||axes.length!==len){
        for(let i=0,p=at;i<group.length;i++,p+=8){
          const c=group[i];
          for(let j=0;j<7;j++)rows[p+j]=c[j];
          rows[p+7]=weight;
        }
        check(e.ub_crown_axes(crowns.p+at*8,len));
        crownAxes.set(group,rows.slice(at,at+len));
      }else{
        if(axes[7]!==weight)for(let p=7;p<len;p+=8)axes[p]=weight;
        rows.set(axes,at);
      }
      at+=len;
    }
    const o=layer.offset,c=canopyPixels,g=wood?trunkPixels:c,r=canopyRGBA;
    c.view().fill(255);
    check(e.ub_canopy(crowns.p,n,c.p,c.n,o[0],o[1],o[2],sx,sz,tx,tz));
    if(wood){
      g.view().set(c.view());
      check(e.ub_canopy_wood(trunks.p,wood,c.p,c.n,g.p,g.n,o[0],o[1],o[2],sx,sz,tx,tz));
    }
    // The projected water stays resident in the high bytes. Restore it
    // from the owner only if another view used the shared scratch tile.
    if(priorWater&&priorWater!==lastPacked)r.view().set(priorWater);
    check(e.ub_canopy_pack(c.p,c.n,g.p,g.n,r.p,r.n/4,+!!priorWater));
    if(water)check(e.ub_canopy_water(waterStamps.p,water,r.p,r.n,o[0],o[2],floodTile[0],floodTile[1]));
    data.set(c.view());if(ground)ground.set(g.view());
    packed.set(r.view());lastPacked=packed;
  }
  function radiance(u){
    const a=light.view();
    a.set(u.ecology.value);a.set(u.lightingPhase.value,4);a.set(u.climateA.value,6);
    a.set(u.climateB.value,10);a.set(u.marine.value,14);
    a[17]=u.inside.value;a[18]=u.desertLight.value;a[19]=u.rain.value;a[20]=u.opening.value;
    a[21]=u.realmLight.value[1];a.set(u.realmAccent.value,22);a.set(u.realmHaze.value,25);
    for(const [k,name] of ['keyTone','ambientTone','realmBed','realmFill','poolHorizon','poolZenith','glowTint'].entries())
      a.set(u[name].value,28+k*3);
    check(e.ub_radiance(light.p,light.n));
    let i=49;
    for(const name of ['keyLight','ambientLight','bedLight','fillLight','horizonLight','zenithLight','lampLight',
                       'bounceLow','bounceHigh','directColor','airColor','rayColor']){
      const n=i<70?3:4;
      (u[name].value??=new Float32Array(n)).set(a.subarray(i,i+n));i+=n;
    }
  }
  function noise(data){
    const f=block(8192),dest=block(32768);
    try{
      f.bytes().set(data);
      check(e.ub_watershed(dest.p,262144,f.p,65536));
      return dest.bytes().slice();
    }finally{dest.dispose();f.dispose()}
  }
  return {camera,transform,projectObject,project,bounds,pack,orb,packets,corridor,lookahead,canopy,radiance,noise,plan,batch,Stream};
})();
