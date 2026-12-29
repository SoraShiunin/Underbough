/* A short-range camera, independent of the WASM rider, journal and trial clock.
 * The view borrows the renderer and immutable meshes. It owns every additional
 * buffer, contact window, effect cache, clock and event subscription it creates. */
const UFlightData=UBlood.block(16);
class UFreecam {
  constructor({course,route,state,seed,world,drop,preview,runTime,runDistance,previewing,fromJournal,audio,exit,rescale,scale,wake,replay}){
    Object.assign(this,{course,source:route,seed,world,previewing,audio,exit,rescale,scale,wake});
    this.replay=replay;
    this.place=-1;
    this.rider={...(replay?replay.init:state)};
    this.drop=previewing?null:drop;
    this.preview=previewing||replay?null:preview;
    this.time=previewing?22:runTime;
    this.distance=previewing?8:runDistance;
    if(replay)this.time=replay.start;
    this.sun=this.time%SKY_CYCLE;
    this.frozen=false;this.showBall=true;this.speed=8;
    this.slow=0;this.fast=0;
    this.keys=new Set();this.look=new Map();this.controller=new AbortController();
    const el=this.el={};
    this.root=document.getElementById('freecam');
    for(const n of this.root.querySelectorAll('[id^="fc-"]'))el[n.id.slice(3)]=n;
    el.biome.hidden=!previewing;
    el.places.hidden=!previewing||typeof UTraverse==='undefined';
    el.reel.hidden=!replay;
    this.root.querySelector('.fc-name small').textContent=replay?'Replay':'Freecam';
    el.biome.replaceChildren(...BIOMES.map((b,i)=>new Option(b.name,String(i))));
    this.root.hidden=false;this.root.removeAttribute('data-clear');
    this.panel(false);this.ball(true);this.freeze(false);this.setSpeed(8);
    this.listen();
    this.choose(previewing?(fromJournal??route.menuBiome??0):biomeId(route,this.rider.z));
    if(previewing&&fromJournal!=null)this.journalView();
    el.flight.focus({preventScroll:true});
  }
  stop(){
    this.keys.clear();this.look.clear();this.vertical=0;this.stick=[0,0];this.vel=[0,0,0];
    this.el.stick.firstElementChild.style.transform='';this.stickId=this.liftId=null;
  }
  release(){
    const v=this.view;
    if(!v)return;
    for(const [map,key] of this.borrowed)map.delete(key);
    v.disposeLayer(v.layer);
    if(v.lower)v.disposeLayer(v.lower);
    UHabitatFX.dispose(v);
    UWild.dispose(v);
    if(v.reefShoal)v.device.dispose(v.reefShoal);
    this.view=null;this.jobs=null;this.borrowed=[];
  }
  dispose(){
    this.controller.abort();this.stop();this.release();
    this.root.hidden=true;this.root.removeAttribute('data-clear');this.root.removeAttribute('data-ready');
  }
  // An immutable seed and one-element order show any biome without ever
  // selecting it in the rider's journal or editing their discovered count.
  choose(id){
    if(!Number.isInteger(id)||!BIOMES[id])return;
    this.lastX=this.lastZ=this.minY=undefined;
    this.still=null;
    this.release();this.borrowed=[];this.stop();this.panel(false);
    const el=this.el,parent=this.course,solo=this.previewing;
    this.id=id;el.biome.value=String(id);el.name.textContent=BIOMES[id].name;
    el.stamp.replaceChildren();uBiomeStamp(el.stamp,id);
    uBiomeStamp(el.loading,id);
    this.root.dataset.biome=String(id);this.root.dataset.ready='false';
    el.loading.hidden=false;
    el.loading.firstElementChild.textContent='Preparing '+BIOMES[id].name+'…';
    el.loading.lastElementChild.value=0;
    this.ready=false;this.notice('',0);
    const s=this.s=solo?{z:8,x:0,hop:0,rot:0,speed:0}:this.rider;
    const route=solo?makeRoute(137):{...this.source,window:null,contacts:[]};
    if(solo){
      route.biome=new BiomePlan({order:()=>[id]},route.seed);
      route.biomeOffset=0;route.passageArt=uPassageEnabled();
      if(typeof UTraverse!=='undefined'){
        UTraverse.enable(route);
        const collection=U_JOURNEY.regions[id].sites;
        el.place.replaceChildren(new Option('Trailhead','-1'),...collection.map((site,i)=>new Option(site.title,String(i))));
        el.place.value=String(this.place);
        if(this.place>=0){
          const q=UTraverse.section(route,this.place*U_JOURNEY.route.landmarkSpacing);
          q.site=true;q.shape=collection[this.place];q.split=false;q.v=this.place;
          s.z=q.z-19;
        }
      }
    }
    const v=this.view=Object.create(SpatialCourse.prototype);
    for(const key of ['device','worldCoarse','ball','stockBall','reducedMotion','effects','sun','heading','side','bump'])v[key]=parent[key];
    Object.assign(v,{clock:solo?0:parent.clock,sceneClock:1,flight:this,layer:v.newLayer(route,solo?[0,0,0]:parent.layer.offset.slice()),
      bits:[],freeBits:[],worldMeshes:new Map(),lastWetHit:null,lower:null});
    this.route=route;refreshContacts(route,s.z);
    const extra=this.drop||this.preview;
    if(extra)v.lower=v.newLayer({...extra.lower,window:null,contacts:[]},extra.below.slice());
    this.home=solo?v.outsidePose(v.layer,s.z,s.x,0,this.world.width/this.world.height,false,0,
      withRoute(route,()=>Math.atan(slopeX(s.z+2.7))),0):
      this.drop?v.dropPose({...this.drop},this.world.width/this.world.height):
      v.outsidePose(v.layer,s.z,s.x,s.hop,this.world.width/this.world.height);
    this.center=this.home.ball.slice();
    this.reset();
    this.jobs=[];
    this.prepare(v.layer,s.z,solo?null:parent.layer);
    if(v.lower)this.prepare(v.lower,8,parent.lower,!!this.preview);
    this.total=this.jobs.length;
    const pass=this.course.device.renderPass;
    if(solo||pass?.home!==id)pass?.warmRegions?.();
  }
  prepare(layer,z,reuse,small=false){
    const v=this.view,route=layer.route,mid=Math.floor(z/SCENE_CHUNK);
    refreshContacts(route,z);
    const software=v.device.mode==='software';
    let lo=small?-1:mid-(software?5:7),hi=small?1:mid+(software?5:7);
    if(this.replay)hi=Math.max(hi,Math.floor(this.replay.hi/SCENE_CHUNK)+(software?5:7));
    withRoute(route,()=>{
      while(!uTrailSafeSeam(lo))lo--;
      while(!uTrailSafeSeam(hi+1))hi++;
    });
    const far=software?22:32;
    layer.nearLo=lo;layer.nearHi=hi;
    const cache=(kind,i)=>{
      const h=reuse?.[kind].get(i);
      if(!h)return false;
      layer[kind].set(i,h);this.borrowed.push([layer[kind],i]);return true;
    };
    const job=fn=>this.jobs.push(()=>withRoute(route,fn));
    for(let i=lo;i<=hi;i++){
      if(!cache('cells',i))job(()=>{
        const surface=new UMesh(1024);
        surface.small=software||v.worldCoarse;
        uTrailChunk(surface,i);uPropsChunk(surface,i,route.seed,'contacts');
        layer.cells.set(i,v.device.upload(surface));
      });
      if(cache('details',i)){cache('groundShadows',i);cache('crowns',i);}
      else job(()=>v.prepareDetail(layer,i,true));
    }
    if(small)return;
    if(route.expedition)job(()=>USites.prepare(v,layer,this.replay?(this.replay.hi+z)*.5:z));
    for(let i=mid-far;i<=(this.replay?Math.floor(this.replay.hi/SCENE_CHUNK):mid)+far;i++){
      if(i>=lo&&i<=hi)continue;
      if(reuse?.distant.has(i)&&reuse.proxies.has(i)){cache('distant',i);cache('proxies',i);continue;}
      job(()=>{
        const pair=v.farBiomePair(i,route);
        layer.distant.set(i,pair[0]);layer.proxies.set(i,pair[1]);
      });
    }
    const valley=Math.floor(z/VALLEY_SECTION),n=Math.ceil(far/3)+1;
    for(let k=valley-n;k<=(this.replay?Math.floor(this.replay.hi/VALLEY_SECTION):valley)+n;k++)if(!cache('valley',k))
      job(()=>layer.valley.set(k,v.uploadScenery(uValleySection(k,route.seed,v.device))));
  }
  // Visible geometry is selected by the real camera frustum in UDevice.
  // Never reuse the ride's "behind me" cut, including at a fresh trailhead.
  renderLayer(layer,{opening,background=true,through=Infinity}){
    const d=this.view.device,opts={offset:layer.offset};
    for(const [i,h] of layer.cells)if(i<=through)d.draw(h,opts);
    if(background){
      for(const h of layer.distant.values())d.draw(h,opts);
      for(const h of layer.valley.values())d.draw(h,opts);
      for(const h of layer.proxies.values())d.draw(h,opts);
    }
    for(const [i,h] of layer.details)if(i<=through)this.view.drawDetail(h,opts);
    if(!d.renderPass)for(const [i,h] of layer.groundShadows)if(i<=through)d.draw(h,{...opts,shadow:true,opacity:.38+.14*opening});
  }
  reset(){
    this.stop();
    const pose=this.home;
    this.eye=pose.eye.slice();
    const [x,y,z]=pose.target.map((t,i)=>t-this.eye[i]);
    this.yaw=Math.atan2(x,z);this.pitch=Math.atan2(y,Math.hypot(x,z));
    this.zoom(pose.fov*180/Math.PI);this.limit();
  }
  // The field guide and the editor take their pictures from these same
  // viewpoints. Keep ordinary Freecam and the paused rider at the ball.
  journalView(){
    if(!this.previewing)return;
    this.reset();
    const [x,y,z]=this.center,view=U_SCENES[this.id].view;
    if(view==='grove'){
      this.eye=[x-.79,y+.65,z+3];this.pitch=-.063;this.zoom(58);
    }else if(view==='channel'){
      this.eye=[x+6.15,y-.34,z+1.86];this.yaw=.62;this.pitch=-.16;this.zoom(57);
    }else if(view==='oasis'){
      this.eye=[x-4.9,y+2.31,z+5];this.yaw=-.514;this.pitch=-.287;this.zoom(65);
    }else if(view==='aurora'){
      this.eye=[x-1.46,y+2.03,z+4];this.pitch=.13;this.zoom(79);
    }
    this.sun=this.time=this.view.clock=this.view.sceneClock=view==='aurora'?127:22;
    this.still=null;
  }
  // Sample the exact uploaded faces. This includes the turned lip, water
  // and banks, but excludes props and trees which the camera can fly past.
  // The rider's collision model and the meshes themselves stay untouched.
  ground(px,pz){
    const layer=this.view.layer,o=layer.offset,x=px-o[0],z=pz-o[2];
    let high=uFloorHeight(layer,x,z);
    if(high===-Infinity){
      // Bridge the open mouths only in the observer. During an actual
      // descent the camera is free to follow the ball between both layers.
      high=withRoute(this.route,()=>altitude(z));
    }
    return high+o[1];
  }
  packFlight(){
    const a=UFlightData.view();
    a.set(this.eye,0);a.set(this.vel,3);a.set(this.center,6);
    a[9]=this.radius??0;a[10]=this.yaw;a[11]=this.pitch;
    return UFlightData;
  }
  readFlight(){
    const a=UFlightData.view();
    for(let i=0;i<3;i++){this.eye[i]=a[i];this.vel[i]=a[3+i]}
    this.radius=a[9];this.yaw=a[10];this.pitch=a[11];
  }
  skim(){
    if(this.drop)return;
    const eye=this.eye,u=this.packFlight();
    for(let i=0;i<6;i++){
      const y=this.lastX===eye[0]&&this.lastZ===eye[2]?this.minY:this.ground(eye[0],eye[2])+.23;
      const settled=UBlood.check(UBlood.e.ub_skim(u.p,u.n,y));
      this.readFlight();
      if(settled){
        this.lastX=eye[0];this.lastY=eye[1];this.lastZ=eye[2];this.minY=y;return;
      }
    }
    if(this.lastX==null){this.reset();return;}
    this.eye=[this.lastX,this.lastY,this.lastZ];this.limit();
  }
  limit(){
    const u=this.packFlight();
    UBlood.check(UBlood.e.ub_limit(u.p,u.n));this.readFlight();
  }
  zoom(deg){
    this.fov=clamp(deg,20,100);this.el.zoom.value=Math.round(this.fov);
    this.el.deg.value=Math.round(this.fov)+'°';
  }
  turn(dx,dy){
    this.yaw+=dx;this.pitch=clamp(this.pitch+dy,-1.567,1.567);
  }
  move(dt){
    const k=code=>Number(this.keys.has(code));
    const along=k('KeyW')-k('KeyS')-this.stick[1],across=k('KeyD')-k('KeyA')+this.stick[0],lift=k('KeyE')-k('KeyQ')+this.vertical;
    const speed=k('ShiftLeft')||k('ShiftRight')?20:k('ControlLeft')||k('ControlRight')?2:this.speed;
    const u=this.packFlight();
    UBlood.check(UBlood.e.ub_fly(u.p,u.n,dt,this.fov,k('ArrowRight')-k('ArrowLeft'),
      k('ArrowUp')-k('ArrowDown'),along,across,lift,speed,+!!this.view.reducedMotion));
    this.readFlight();
    const a=u.view(),f=[a[12],a[13],a[14]],out=a[15];
    this.skim();
    this.pose={eye:this.eye,target:f.map((x,i)=>this.eye[i]+x),ball:this.center,heading:this.home.heading,fov:this.fov*Math.PI/180};
    if(this.radius>39.9&&out>0)this.notice('40 m limit  ·  Recenter to return',1);
  }
  draw(dt,elapsed){
    const v=this.view,el=this.el;
    if(!this.ready){
      const start=performance.now();
      while(this.jobs.length&&performance.now()-start<13)this.jobs.shift()();
      const progress=el.loading.lastElementChild;
      if(this.jobs.length){
        progress.value=1-this.jobs.length/Math.max(1,this.total);
        return;
      }
      // The first non-local frame can otherwise block the browser on a
      // driver link. Keep exit and biome selection live throughout the wait.
      const pass=v.device.renderPass;
      if(pass?.preparingRegions&&pass.home!==this.id){
        if(progress.hasAttribute('value')){
          el.loading.firstElementChild.textContent='Preparing landscapes…';
          progress.removeAttribute('value');
        }
        return;
      }
      progress.value=1;
      this.ready=true;
      el.loading.hidden=true;this.root.dataset.ready='true';
      this.notice(this.replay?'Space to freeze · Drag the timeline to rewind':matchMedia('(pointer:coarse)').matches?'Drag to look · Pinch to zoom':'WASD to fly · Drag to look · Q / E for height',4.5);
      dt=0;
    }
    const step=Math.min(.09,dt);
    if(this.replay)this.replay.move(this,step);else this.move(step);
    if(this.hint>0&&(this.hint-=dt)<=0)this.notice('',0);
    // Let the browser retain the last presented frame while scenery and lens
    // are both still. Keyboard, touch, hints and slider input stay responsive.
    if(this.frozen){
      const last=this.still,eye=this.eye;
      if(last&&last[0]===eye[0]&&last[1]===eye[1]&&last[2]===eye[2]&&
        last[3]===this.yaw&&last[4]===this.pitch&&last[5]===this.fov&&last[6]===this.showBall&&
        last[7]===this.sun&&last[8]===this.world.width&&last[9]===this.world.height)return this.hint>0;
      this.still=[...eye,this.yaw,this.pitch,this.fov,this.showBall,this.sun,this.world.width,this.world.height];
    }else this.still=null;
    const tick=this.frozen?0:step;
    if(!this.replay)this.time+=tick;
    if(!this.replay)this.sun=(this.sun+tick)%SKY_CYCLE;
    const phase=Math.floor((this.sun+SKY_CYCLE-179)%SKY_CYCLE);
    if(+el.clock.value!==phase)el.clock.value=phase;
    const z=this.eye[2]-v.layer.offset[2],seed=this.previewing?this.route.seed:this.seed;
    const light=trailAtmosphere(this.time,this.distance,seed,false,false,v.reducedMotion,this.sun);
    withRoute(this.route,()=>{
      biomeAtmosphere(light,this.route,z);
      uWorldClimate(light,this.route,z,this.time);
      if(this.replay?.event)UPhenomena.color(light,this.replay.event,this.replay.phase,U_JOURNEY.events.amount,v.reducedMotion);
      else if(!this.previewing&&!this.replay&&this.course.explore?.active){
        const e=this.course.explore.event;
        if(e&&e.id===this.id)UPhenomena.color(light,e.kind,(this.time-e.start)/U_JOURNEY.events.duration,U_JOURNEY.events.amount,v.reducedMotion);
      }
      if(el.period.textContent!==light.period){
        el.period.textContent=light.period;el.clock.setAttribute('aria-valuetext',light.period);
      }
      if(tick>0)this.audio.update(tick,{speed:0,freecam:true,rain:light.rain,night:light.night,world:light.world,biomeSound:light.biomeSound});
      this.station=z;
      v.draw(null,this.world.width,this.world.height,this.s,tick,false,this.drop,this.preview,this.distance,light);
    });
    if(dt>0){
      const u=UBlood.quality,a=u.view();
      a[0]=this.slow;a[1]=this.fast;a[2]=this.scale;
      const resize=UBlood.check(UBlood.e.ub_budget(u.p,u.n,1,elapsed,step,0)),b=u.view();
      this.slow=b[0];this.fast=b[1];this.scale=b[2];
      if(resize)this.rescale(this.scale);
    }
  }
  notice(text,seconds){
    if(this.el.hint.textContent!==text)this.el.hint.textContent=text;
    this.hint=seconds;
  }
  panel(show){
    this.el.panel.hidden=!show;this.el.tune.setAttribute('aria-expanded',String(show));
    if(show)this.notice('',0);
  }
  clean(value){
    this.panel(false);this.root.toggleAttribute('data-clear',value);
    this.el.flight.focus({preventScroll:true});this.notice('',0);
  }
  ball(on){this.showBall=on;this.el.ball.setAttribute('aria-pressed',String(on));}
  freeze(on){
    this.frozen=on;this.el.pause.setAttribute('aria-pressed',String(on));
    this.el.pause.querySelector('span').textContent=on?'Resume':'Freeze';
    this.el.pause.setAttribute('aria-label',on?'Resume scenery':'Freeze scenery');
    this.el.pause.title=on?'Resume scenery (Space)':'Freeze scenery (Space)';
    const p=this.el.pause.querySelector('path');
    p.setAttribute('d',on?'M6 4l13 8-13 8Z':'M8 5v14m8-14v14');
    p.setAttribute('stroke-width',on?'1.8':'3');
    if(on){this.notice('',0);this.audio.update(.04,{active:false,speed:0});}
  }
  setSpeed(speed){
    this.speed=speed;
    for(const n of this.root.querySelectorAll('[data-speed]'))n.setAttribute('aria-pressed',String(+n.dataset.speed===speed));
  }
  listen(){
    const el=this.el,signal=this.controller.signal;
    // A frozen, stationary view sleeps entirely between input events. Use
    // the game's coalescing scheduler, including after releasing movement.
    const on=(n,name,fn,opts={})=>n.addEventListener(name,event=>{
      const sleeping=this.frozen;
      fn(event);
      if(sleeping&&!signal.aborted)this.wake();
    },{...opts,signal});
    const tap=(name,fn)=>on(el[name],'click',event=>{
      fn();
      if(event.detail>0&&name!=='exit'&&el.panel.hidden)el.flight.focus({preventScroll:true});
    });
    on(this.world,'webglcontextrestored',()=>{this.still=null;});
    on(document,'visibilitychange',()=>{this.still=null;});
    tap('tune',()=>this.panel(el.panel.hidden));tap('exit',this.exit);
    tap('home',()=>this.reset());tap('ball',()=>this.ball(!this.showBall));
    tap('pause',()=>this.freeze(!this.frozen));tap('hide',()=>this.clean(true));
    this.replay?.bind(this,on);
    on(el.place,'change',()=>{this.place=+el.place.value;this.choose(this.id);el.flight.focus({preventScroll:true})});
    on(el.biome,'change',()=>{this.place=-1;if(this.previewing)this.choose(+el.biome.value);el.flight.focus({preventScroll:true});});
    for(const n of this.root.querySelectorAll('[data-speed]'))on(n,'click',()=>this.setSpeed(+n.dataset.speed));
    for(const n of this.root.querySelectorAll('[data-sky]'))on(n,'click',()=>{this.sun=+n.dataset.sky;});
    on(el.clock,'input',()=>{this.sun=(+el.clock.value+179)%SKY_CYCLE;});
    on(el.zoom,'input',()=>this.zoom(+el.zoom.value));
    const surface=el.flight;
    on(window,'keydown',e=>{
      if(e.metaKey||e.altKey)return;
      if(e.code==='Escape'){
        e.preventDefault();e.stopImmediatePropagation();
        if(!e.repeat){if(!el.panel.hidden)this.panel(false);else this.exit();}
        return;
      }
      if(!this.ready)return;
      if(e.target.matches?.('input,select')&&['ArrowUp','ArrowLeft','ArrowDown','ArrowRight','Space'].includes(e.code))return;
      if(e.code==='Space'&&e.target.matches?.('button')&&e.target.matches(':focus-visible'))return;
      const key=e.code;
      if(!['KeyW','KeyS','KeyA','KeyD','KeyE','KeyQ','ShiftLeft','ShiftRight','ControlLeft','ControlRight','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyH','KeyR','KeyB'].includes(key))return;
      e.preventDefault();e.stopImmediatePropagation();this.keys.add(key);
      if(e.repeat)return;
      if(key==='KeyR')this.reset();
      if(key==='Space')this.freeze(!this.frozen);
      if(key==='KeyH')this.clean(!this.root.hasAttribute('data-clear'));
      if(key==='KeyB')this.ball(!this.showBall);
    },{capture:true});
    on(window,'keyup',e=>this.keys.delete(e.code));
    on(surface,'wheel',e=>{e.preventDefault();this.zoom(this.fov+clamp(e.deltaY*.041,-8,8));},{passive:false});
    on(surface,'pointerdown',e=>{
      if(e.button!==0||this.look.size>=2)return;
      surface.focus({preventScroll:true});this.panel(false);this.notice('',0);
      surface.setPointerCapture(e.pointerId);
      this.look.set(e.pointerId,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,moved:false});
      if(this.look.size===2)for(const p of this.look.values())p.moved=true;
    });
    on(surface,'pointermove',e=>{
      const p=this.look.get(e.pointerId);if(!p)return;
      const dx=e.clientX-p.x,dy=e.clientY-p.y;
      if(Math.hypot(e.clientX-p.startX,e.clientY-p.startY)>4)p.moved=true;
      if(this.look.size===2){
        const q=[...this.look.values()].find(a=>a!==p);
        const ratio=Math.max(10,Math.hypot(p.x-q.x,p.y-q.y))/Math.max(10,Math.hypot(e.clientX-q.x,e.clientY-q.y));
        this.zoom(this.fov*ratio);
      }else{
        const gain=(this.fov/60)*2.65/Math.max(440,Math.min(innerHeight,innerWidth));
        this.turn(dx*gain,-dy*gain);
      }
      p.x=e.clientX;p.y=e.clientY;
    });
    for(const event of ['pointerup','pointercancel','lostpointercapture'])on(surface,event,e=>{
      const p=this.look.get(e.pointerId);
      if(p&&!p.moved&&event==='pointerup'&&this.root.hasAttribute('data-clear'))this.clean(false);
      this.look.delete(e.pointerId);
    });
    const analog=(n,field,change)=>{
      on(n,'pointerdown',e=>{
        if(this[field]!==null)return;
        this[field]=e.pointerId;n.setPointerCapture(e.pointerId);change(e);
      });
      on(n,'pointermove',e=>{if(this[field]===e.pointerId)change(e);});
      for(const event of ['pointerup','lostpointercapture','pointercancel'])on(n,event,e=>{
        if(this[field]===e.pointerId){this[field]=null;change(null);}
      });
    };
    for(const [id,value] of [['up',1],['down',-1]])analog(el[id],'liftId',e=>{this.vertical=e?value:0;});
    analog(el.stick,'stickId',e=>{
      const r=el.stick.getBoundingClientRect();
      let dx=e?e.clientX-r.left-r.width/2:0,dy=e?e.clientY-r.top-r.height/2:0;
      const len=Math.max(32,Math.hypot(dx,dy));
      this.stick=[dx/len,dy/len];
      el.stick.firstElementChild.style.transform='translate('+dx*32/len+'px,'+dy*32/len+'px)';
    });
  }
}
