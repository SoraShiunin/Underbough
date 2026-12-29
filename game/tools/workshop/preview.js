// Included in the local preview only. Use the actual menu, flight object,
// renderer and placements, with the save-free, single-biome camera route.
(()=>{
  const el=id=>document.getElementById(id);
  const title=el('open-freecam');
  let cam,painting=false,pending,epoch=0;
  const choose=UFreecam.prototype.choose;
  UFreecam.prototype.choose=function(id){
    cam=this;
    return choose.call(this,id);
  };
  let lab,playing,speaker;
  function audition(kind,config,play,take=0){
    const engine=lab??={ctx:new OfflineAudioContext(1,1,24000)};
    const {buffer,gain,rate}=UHabitatAudio.voice(engine,kind,config,.17+.62*.83,take);
    if(playing){playing.stop();playing=null}
    if(play&&gain){
      speaker??=new AudioContext();
      if(speaker.state==='suspended')speaker.resume();
      const node=playing=speaker.createBufferSource(),master=speaker.createGain();
      master.gain.value=.7*gain;
      node.buffer=buffer;node.playbackRate.value=rate;
      node.connect(master).connect(speaker.destination);
      node.onended=()=>{node.disconnect();master.disconnect();if(playing===node)playing=null};
      node.start();
    }
    const a=buffer.getChannelData(0),N=118,points=[];
    for(let i=0;i<N;i++){
      let v=0;
      for(let j=Math.floor(i*a.length/N);j<(i+1)*a.length/N;j++)v=Math.max(v,Math.abs(a[j]));
      points.push(v*config.volume);
    }
    return {duration:buffer.duration/rate,points,playing:!!playing};
  }
  function apply({id,value,clock,stopped,show,pose,object}){
    if(!cam||!cam.previewing)return;
    const profile=structuredClone(value);
    const previous=U_SCENES[id];
    U_SCENES[id]=profile;
    U_DAYLIGHT[id]=uDaylight(profile);
    const change=cam.id!==id,rebuild=['growth','ridgeRelief','ridgeDetail'].some(k=>previous[k]!==profile[k]);
    if(change||rebuild){
      const remembered=!change?[cam.eye.slice(),cam.yaw,cam.pitch,cam.fov]:null;
      cam.choose(id);
      if(remembered){
        [cam.eye,cam.yaw,cam.pitch]=remembered;cam.zoom(remembered[3]);
      }
    }else if(JSON.stringify(profile.props)!==JSON.stringify(previous.props)){
      cam.view.layer.arrangements?.clear();
    }
    if(pose){
      cam.reset();
      const p=cam.center;
      if(pose==='grove'){cam.eye=[p[0]-.79,p[1]+.65,p[2]+3];cam.pitch=-.063;cam.zoom(58)}
      if(pose==='bank'){cam.eye=[p[0]+6.15,p[1]-.34,p[2]+1.86];cam.yaw=.62;cam.pitch=-.16;cam.zoom(57)}
      if(pose==='air'){cam.eye=[p[0]+1.84,p[1]+8.4,p[2]-10.2];cam.yaw=-.10;cam.pitch=-.44;cam.zoom(62)}
      if(pose==='reverse'){cam.eye=[p[0]+6,p[1]+5.5,p[2]+33];cam.yaw=Math.PI+.18;cam.pitch=-.05;cam.zoom(66)}
    }
    const kind=object==='land'?'hole':object||'';
    const entry=profile.objects[kind];
    const stamp=entry?[entry.model,entry.detail,entry.color,entry.edge].join('|'):'';
    WorkshopTrail.display(cam,kind,stamp,pose);
    cam.freeze(stopped);cam.ball(show);
    if(!cam.root.hasAttribute('data-clear'))cam.clean(true);
    if(clock!=null){
      cam.time=cam.sun=cam.view.clock=cam.view.sceneClock=clock;
    }
    if(pose==='journal')cam.journalView();
    cam.still=null;cam.wake();
    epoch++;
  }
  // Coalesce slider events into at most one update per frame. Only edits
  // changing actual mesh dimensions regenerate the camera's local cells.
  window.__ubWorkshop={
    audition,
    ballPreview(canvas){
      const paint=UnderboughInterface.turntable(canvas);
      let prev,verts;
      return (style,angle,tilt,drag)=>{
        if(prev!==style){verts=uHeroMesh(true,UBall.clean(style)).vertices;prev=style}
        paint(verts,style.finish,angle,tilt,drag?206:408);
      };
    },
    names:U_HABITATS.map(h=>({branch:h.barrier,leaf:h.bank,puddle:h.slick,hole:h.mouth})),
    update(settings){
      if(pending&&!settings.pose)settings.pose=pending.pose;
      pending=settings;
      if(painting)return;
      painting=true;
      requestAnimationFrame(()=>{painting=false;const s=pending;pending=null;apply(s)});
    },
    photo(){
      if(!cam?.ready)return null;
      cam.still=null;cam.draw(0,0);
      return cam.world.toDataURL('image/jpeg',.965);
    },
    status(){
      if(!cam)return null;
      const d=cam.view.device;
      return {id:cam.id,ready:cam.ready&&!painting,epoch,...WorkshopTrail.status(),
        at:cam.eye[2],clock:cam.sun,frozen:cam.frozen,ball:cam.showBall,
        width:cam.world.width,height:cam.world.height,
        draws:d.stats?.draws,triangles:d.stats?.visibleTriangles,
        renderer:cam.world.dataset.renderer};
    }
  };
  const wait=()=>{
    if(title.hidden||title.disabled||el('primary').disabled||!el('world').dataset.renderer){
      requestAnimationFrame(wait);return;
    }
    title.click();
    if(!cam){requestAnimationFrame(wait);return}
    cam.freeze(true);cam.clean(true);
    parent.postMessage('workshop-ready',location.origin);
  };
  addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&['KeyS','KeyZ','KeyY'].includes(e.code)){
      e.preventDefault();e.stopImmediatePropagation();
      parent.postMessage('workshop-'+(e.code==='KeyS'?'save':e.code==='KeyY'||e.shiftKey?'redo':'undo'),location.origin);
      return;
    }
    if(e.key==='Escape'){
      e.preventDefault();e.stopImmediatePropagation();
      parent.postMessage('workshop-focus',location.origin);
    }
  },true);
  requestAnimationFrame(wait);
})();
