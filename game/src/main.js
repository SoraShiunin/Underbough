(() => {
  'use strict';
  const world=document.getElementById('world');
  // Only a Safirey game page can opt into the title-screen return control.
  // The host owns navigation. No game state is exchanged across origins.
  if(window.parent && window.parent!==window){
    const back=document.getElementById('safirey-back');
    window.addEventListener('message',event=>{
      if(event.source!==window.parent || event.data?.type!=='safirey:launch' ||
         !['https://www.safirey.com','https://safirey.safirey.chatgpt.site'].includes(event.origin))return;
      const label=event.data.lang==='fr'?'Retour à Safirey':event.data.lang==='pt-PT'?'Voltar à Safirey':'Back to Safirey';
      back.setAttribute('aria-label',label);
      back.title=label;
      back.onclick=()=>window.parent.postMessage('underbough:back',event.origin);
      back.hidden=false;
      window.parent.postMessage('underbough:ready',event.origin);
    });
  }
  const audio=new ForestSound();
  const passageCue=typeof RedwoodPassageCue==='function'?new RedwoodPassageCue():null;
  // Only gameplay and warming need a continuous clock. Audio decodes can
  // finish while a static menu sleeps, so the real voice reports its own key.
  audio.onTrack=key=>{world.dataset.musicTrack=key;};
  world.dataset.musicTrack='';
  let framePending=false,launchFence;
  // Driver-specific variants (such as alpha coverage) can still compile at
  // first draw. Mark the actual frame, not just program linking. Never block
  // the JS thread or poll after the handoff to the simulation.
  function releaseLaunch(){
    const job=launchFence;launchFence=null;
    if(job?.sync&&!job.gl.isContextLost())job.gl.deleteSync(job.sync);
  }
  function markLaunch(){
    releaseLaunch();
    const d=course.device,g=d.gl;
    if(!d.renderPass||d.lost||!g?.fenceSync||!g.clientWaitSync)return;
    const sync=g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE,0);
    if(sync){g.flush();launchFence={gl:g,sync,layer:course.layer,pass:d.renderPass,tries:0}}
  }
  function launchPending(){
    const job=launchFence;
    if(!job)return false;
    const g=job.gl;
    if(job.layer===course.layer&&job.pass===course.device.renderPass&&!g.isContextLost()&&
       job.tries++<18&&g.clientWaitSync(job.sync,0,0)===g.TIMEOUT_EXPIRED)return true;
    releaseLaunch();return false;
  }
  function requestFrame(){
    if(!framePending){framePending=true;requestAnimationFrame(frame);}
  }
  const inputs=new Set();
  const keyMap={ArrowLeft:'left',KeyA:'left',ArrowRight:'right',KeyD:'right',ArrowUp:'fast',KeyW:'fast',ArrowDown:'slow',KeyS:'slow'};
  let mode='loading',sim,course,seed,lastTime=0,best=Infinity,needsFrame=true,budget=1,runAudioUnlock;
  // Idle menus and paused rides have no animation loop to redraw the canvas.
  world.addEventListener?.('webglcontextrestored',()=>{needsFrame=true;requestFrame()});
  let atmosphere,journey=null,biomeNotice=null;
  let storage;try{storage=window.localStorage;}catch{}
  const book=new BiomeBook(storage);
  let classic,endless;
  const wild=typeof UExploration==='function'?new UExploration(storage,world,requestFrame):null;
  function trailBiome(){return journey?biomeId(route,state.z):0;}
  function changeBiome(kind,id){
    if(kind==='auto')book.automatic(id,trailBiome());
    if(kind==='toggle'&&!book.toggle(id))return;
    if(kind==='choose'&&!book.choose(id))return;
    if(journey&&!multi?.run)journey.schedule(route.biomeOffset+state.z,kind==='choose'?id:undefined);
    ui.biomeSettings?.(book,journey?trailBiome():null);
    ui.deck?.trail(book);
  }
  const motionPreference=typeof matchMedia==='function'?matchMedia('(prefers-reduced-motion: reduce)'):null;
  const motionKey='underbough.motion.v1';
  let motionOverride;
  try {const saved=window.localStorage.getItem(motionKey);if(saved==='reduced'||saved==='standard')motionOverride=saved==='reduced';}catch{}
  const reduceMotion=()=>motionOverride??motionPreference?.matches??false;
  function refreshMotion(){
    ui.setMotion?.(reduceMotion());
    if(!course)return;
    course.reducedMotion=reduceMotion();
    climate();
    needsFrame=true;requestFrame();
  }
  function climate(){
    atmosphere=trailAtmosphere(runTime,runDistance,seed,trial,mode==='title',reduceMotion());
    if(journey||(mode==='title'&&route.biome))atmosphere=biomeAtmosphere(atmosphere,route,state.z);
    wet=atmosphere.rain; // Keep the original weather clock for run telemetry.
    if(!trial&&typeof uWorldClimate==='function'&&uJourneyArt(route))uWorldClimate(atmosphere,route,state.z,mode==='title'?0:runTime);
    if(wild?.active)wild.sky(atmosphere,route,state,runTime,runDistance,drop);
  }
  let uiClock=0,lastAir=0,slowTime=0,headroomTime=0,nextLeafRustle=0;
  let route,preview=null,drop=null,runDistance=0,runTime=0,wet=0,openings=0,leaves=0,trial=false;
  const seen=new Map(),sweep=new UContactWindow();
  const clock=UBlood.block(6),axes=UBlood.block(2);
  const session=UBlood.block(7),slices=UBlood.block(30);
  session.view().fill(0);
  const modes=['loading','title','warming','playing','paused','finished','freecam'];
  const actions={home:1,start:2,prepared:3,pause:4,resume:5,finish:6,fly:7,return:8,blur:9};
  function transition(action,timed=false,match=null,edition=0,retry=false){
    const competition=match?(match.source==='online'?2:1):0;
    const ok=UBlood.check(UBlood.e.ub_command(session.p,session.n,actions[action],+timed,
      competition,+!!document.hidden,route?.edition??0,edition,+retry));
    const a=session.view();mode=modes[a[0]];trial=!!a[2];
    return !!ok;
  }
  function progress(kind,distance=0,seconds=0){
    UBlood.check(UBlood.e.ub_progress(clock.p,clock.n,kind,distance,seconds));
    const a=clock.view();
    runDistance=a[0];runTime=a[1];openings=a[2];leaves=a[3];
    return a[5];
  }
  const fetchRecord=()=>{try{return readTrialRecord(window.localStorage,ROUTE_END);}catch{return null;}};
  let savedTrial=fetchRecord(),pace=null,guideId=-1,multiRiders=[];
  let capture=null,ghost=null,ghostPose=null;
  const rivalState=(ended=mode==='finished')=>({distance:runDistance,x:state.x,z:state.z,speed:state.speed,depth:route?.depth||0,routeKey:route?.seed??0,finished:ended,time:runTime});
  let state={z:0,x:0,vx:0,speed:RIDE_MIN_SPEED,hop:0,time:0,rot:0};
  const newSeed=()=>crypto.getRandomValues(new Uint32Array(1))[0];
  const ui=new GameUI({start:()=>start(false),race:()=>start(true),replay:()=>{if(savedTrial)start(true,false,savedTrial.seed);},
    ghost:()=>{if(savedTrial?.ghost)start(true,false,savedTrial.seed,null,true);},
    retry:()=>{if(multi?.run){if(!multi.retry())menu();}else start(trial,true,null,null,mode==='paused'&&!!ghost);},menu:()=>menu(),pause:()=>pause(),resume:()=>resume(),mute:v=>audio.mute(v),
    showBiomes:()=>{
      ui.biomeSettings(book,journey?trailBiome():null,true);
      if(book.count>1)course?.device.renderPass?.warmRegions?.();
    },
    changeBiome,
    toggleMotion:()=>{
      motionOverride=!reduceMotion();
      try{window.localStorage.setItem(motionKey,motionOverride?'reduced':'standard');}catch{}
      refreshMotion();
    },
    enableAudio:()=>{
      if(mode==='title')audio.setMenu(true);
      audio.mute(false);return audio.start();
    }});
  const begin=document.getElementById('primary'),raceButton=document.getElementById('race'),
    restartButton=document.getElementById('secondary'),beginLabel=document.getElementById('primary-label'),description=document.getElementById('description');
  const multi=typeof UnderboughMulti==='function'?new UnderboughMulti({enabled:true,own:rivalState,exit:()=>menu(),
    start:r=>start(r.mode==='trial',false,r.seed,r)}):null;
  const multiEnd=document.getElementById('multi-end');
  const freeButton=document.getElementById('open-freecam');
  let flight=null;
  // Interactive choice comes first. Let parallel shader compilation overlap
  // a visit to the menu, without holding up the first trail or a quick start.
  const warmGallery=()=>{
    if(mode==='title'&&!document.hidden)course?.device.renderPass?.warmRegions?.();
  };
  freeButton.addEventListener('pointerenter',warmGallery);
  freeButton.addEventListener('focus',warmGallery);
  freeButton.addEventListener('click',()=>openFlight());
  function openFlight(fromJournal,replay=false){
    if(flight||!course||freeButton.hidden||multi?.run||trial||!['title','paused'].includes(mode))return;
    if(fromJournal!=null){
      if(mode!=='title'||!ui.biomeDialog.open||!BIOMES[fromJournal])return;
      ui.biomeDialog.close();
    }
    clearInput();
    const originalBudget=budget;
    const exit=()=>{
      if(!flight)return;
      flight.dispose();flight=null;transition('return');
      clearInput();budget=originalBudget;resize();lastTime=0;needsFrame=true;
      ui.nodes.shell.hidden=false;freeButton.focus({preventScroll:true});
      audio.update(0,{active:false,speed:0});audio.suspend(mode==='paused'||document.hidden);
      if(mode==='title')audio.setMenu(true);
      multiChrome();requestFrame();
      if(fromJournal!=null){
        // Return to the picture the visitor chose. The pending ride choice
        // is applied when they eventually leave the journal for the title.
        ui.biomeSettings(book,null,true);
        const row=ui.nodes['biome-grid'].children[fromJournal];
        row.firstElementChild.focus({preventScroll:true});
        row.scrollIntoView({block:'nearest'});
      }
    };
    const previewing=mode==='title';
    const clip=replay&&mode==='paused'&&!drop?wild?.tape.snapshot():null;
    flight=new UFreecam({course,route,state,seed,world,drop,preview,runTime,runDistance,previewing,fromJournal,audio,exit,replay:clip,
      rescale:scale=>{budget=scale;resize();},scale:budget,wake:requestFrame});
    if(!transition('fly')){flight.dispose();flight=null;return;}
    lastTime=0;ui.nodes.shell.hidden=true;
    audio.suspend(false);
    if(previewing)audio.setMenu(false);
    if(!ui.muted)void audio.start().then(ok=>{if(ok)ui.setAudioStarted();});
    requestFrame();
  }
  const multiBoardEnd=document.getElementById('multi-results-board'),scoreReceipt=document.getElementById('multi-save-result');
  multiBoardEnd?.addEventListener('click',()=>{
    const r=multi?.run;if(!r)return;
    multi.openBoard(r.mode,r.source==='bots'?'bots':'online',r.difficulty);
  });
  multiEnd?.addEventListener('click',()=>{if(multi?.run&&(mode==='playing'||mode==='warming')){if(trial||mode==='warming')menu();else finish(true);}});
  function multiChrome(){
    wild?.visibility(mode,drop);
    freeButton.hidden=!!multi?.run||trial||!(mode==='paused'||(mode==='title'&&!begin.disabled));
    if(multi?.el.multi){multi.el.multi.hidden=mode!=='title';multi.el.multi.disabled=begin.disabled;}
    if(multiEnd){
      const warm=mode==='warming'&&multi?.run?.source==='online';
      multiEnd.hidden=!warm&&(mode!=='playing'||!multi?.run||trial&&multi.run.source!=='online');
      multiEnd.textContent=trial||warm?'Leave race':'End run';
    }
    if(multiBoardEnd)multiBoardEnd.hidden=mode!=='finished'||!multi?.run;
    if(scoreReceipt)scoreReceipt.hidden=mode!=='finished'||!multi?.run;
    if(multi?.run?.source==='online'&&mode==='playing')ui.nodes.pause.hidden=true;
  }
  ui.deck=globalThis.UnderboughInterface?.(ui,{
    visit:openFlight,
    turntable(active){
      // Draw just the trail behind the editor once. Rotating or painting
      // the ceramic only redraws the small on-demand canvas.
      if(course&&mode==='title'){course.editing=active;needsFrame=true;requestFrame();}
    },
    equip(style){
      if(course){course.setBall(style);needsFrame=true;requestFrame();}
    }
  });
  ui.deck?.trail(book);
  // Reframe the menu only after closing the journal. Choosing a landscape
  // must never start a run, grant progress or rebuild a paused course.
  ui.biomeDialog?.addEventListener('close',()=>{
    if(mode!=='title'||!course||book.order(seed)[0]===(route.menuBiome||0))return;
    route=trailhead(seed);course.reset(route);climate();needsFrame=true;
    begin.disabled=raceButton.disabled=true;beginLabel.textContent='Preparing trail…';
    multiChrome();requestFrame();
  });
  ui.setSavedTrail(savedTrial);
  ui.setMotion?.(reduceMotion());
  motionPreference?.addEventListener?.('change',refreshMotion);
  begin.disabled=true;
  const touch=new TouchDrive(ui.nodes.touch,()=>mode==='playing',()=>ui.deck?.reveal());
  const clearInput=()=>{inputs.clear();touch.reset();};
  const active=dir=>{
    for(const k of inputs)if(keyMap[k]===dir)return true;
    return false;
  };
  let pixelArea=0;
  function resize(){
    const displayRatio=Math.min(devicePixelRatio||1,1.65);
    const fullScale=Math.min(displayRatio,1920/Math.max(1,innerWidth),1080/Math.max(1,innerHeight));
    // Leave the HTML overlay at device resolution. Only seed the scene on
    // startup or a substantial change of viewport, never on an adaptive step.
    const area=innerWidth*innerHeight*fullScale*fullScale;
    if(area>0&&!flight&&(!pixelArea||area>pixelArea*1.5||area<pixelArea*.67)){
      if(UBlood.tier){
        const initial=UBlood.e.ub_start_scale(area,UBlood.tier);
        budget=area>pixelArea?Math.min(initial,budget):Math.min(initial,budget*Math.sqrt(pixelArea/area));
        slowTime=headroomTime=0;
      }
      pixelArea=area;
    }
    const scale=fullScale*budget;
    const w=Math.max(2,Math.round(innerWidth*scale)),h=Math.max(2,Math.round(innerHeight*scale));
    // On a busy GPU, writing either canvas dimension can wait for every
    // outstanding draw. Keep the swap chain fixed across Blood budget steps.
    const device=course?.device,internal=!!device?.renderPass;
    const dw=internal?Math.max(2,Math.round(innerWidth*fullScale)):w;
    const dh=internal?Math.max(2,Math.round(innerHeight*fullScale)):h;
    if(world.width===dw&&world.height===dh&&(!internal||(device.sceneWidth===w&&device.sceneHeight===h)))return;
    if(internal){device.sceneWidth=w;device.sceneHeight=h}
    if(world.width!==dw)world.width=dw;
    if(world.height!==dh)world.height=dh;
    needsFrame=true;
    if(mode!=='loading')requestFrame();
  }
  function readState(){
    sim.copy(state);
  }
  function clearCourseState(){
    seen.clear();guideId=-1;biomeNotice=null;ui.clearNotes();drop=null;preview=null;wet=0;
    UBlood.check(UBlood.e.ub_reset_clock(clock.p,clock.n,trial?ROUTE_END:0));
    progress(0);
    passageCue?.reset();
    lastAir=0;nextLeafRustle=0;uiClock=1;lastTime=0;needsFrame=true;
    clearInput();readState();world.dataset.musicPlaying='false';world.dataset.rain='0.000';climate();
  }
  function trailhead(nextSeed){
    const r=makeRoute(nextSeed);
    // The title uses the first landscape of the selected Endless rotation.
    // Keep this plan strictly separate from the live journey and trial data.
    r.menuOrder=book.order(nextSeed);
    r.menuBiome=r.menuOrder[0];
    if(r.menuBiome||r.menuOrder.length>1){r.biome=new BiomePlan(book,nextSeed);r.biomeOffset=0;}
    else if(typeof u27Ecologies!=='undefined'&&u27Ecologies.has(0))r.trailheadArt=true;
    if(typeof uPassageEnabled==='function')r.passageArt=uPassageEnabled();
    if(wild)UTraverse.enable(r);
    return setRoute(r);
  }
  let launchDraw=false;
  function start(isTrial,retry=false,replaySeed=null,multiRun=null,chase=false){
    if(!sim||!course||mode==='warming')return;
    book.save();
    // The title warmed this exact seed and order. Reuse its static buffers
    // only for a matching solo start. Always attach a fresh progress plan.
    const order=mode==='title'&&!isTrial&&!multiRun?book.order(seed):null;
    const reuse=!!order&&route.depth===0&&route.menuOrder?.length===order.length&&
      order.every((id,i)=>id===route.menuOrder[i]);
    if(replaySeed!==null)seed=replaySeed;
    else if(!reuse&&!(isTrial&&retry))seed=newSeed();
    if(!transition('start',isTrial,multiRun,!multiRun&&replaySeed!==null?savedTrial.edition:0,retry))return;
    const edition=session.view()[5];
    pace=session.view()[6]?new TrailPace(ROUTE_END,savedTrial?.seed===seed?savedTrial:null,edition):null;
    // Only the explicit solo ghost action opts into a second rider. Neither a
    // multiplayer seed collision nor an ordinary retry can enable playback.
    capture=pace?new TrialCapture(seed):null;ghostPose=null;
    ghost=chase&&pace?.reference?TrialGhost.read(pace.reference,ROUTE_END):null;
    if(!reuse)route=makeRoute(seed,0,trial?ROUTE_END:Infinity,edition);
    if(typeof uPassageEnabled==='function')route.passageArt=!isTrial&&!multiRun&&uPassageEnabled();
    const sharedBiomes=multiRun&&!trial?{order:seed=>UBooks.rotation(seed),forward:()=>null}:null;
    journey=trial?null:new BiomePlan(sharedBiomes||book,seed);
    multiRiders=[];
    if(journey){route.biome=journey;route.biomeOffset=0;}
    const exploring=wild&&journey&&!multiRun;
    if(exploring&&!route.expedition)UTraverse.enable(route);
    else if(exploring&&reuse&&UTraverse.reuseTrailhead(route))course.staging?.reuse(course.layer);
    sim=exploring?(endless??=new UEndlessMotion()):classic;
    wild?.begin(!!exploring);
    if(reuse&&course.biomeStamp){
      const layer=course.layer;
      // The renderer can keep all the buffers behind the new stamps.
      layer.bioRev=journey.rev;
      for(const i of layer.cells.keys())layer.biomeCells.set(i,course.biomeStamp(route,i));
      for(const i of layer.distant.keys())layer.biomeFar.set(i,course.biomeStamp(route,i));
      for(const i of layer.valley.keys())layer.biomeVale.set(i,course.biomeStamp(route,i,VALLEY_SECTION));
    }
    setRoute(route);
    sim.start_segment(0,0,0,RIDE_MIN_SPEED,trial?ROUTE_END:0,0);
    if(!reuse)releaseLaunch();
    course.reset(route,reuse,!!ghost);clearCourseState();
    launchDraw=!reuse&&!multiRun&&!!course.device.renderPass;
    course.departing=!!order&&!course.reducedMotion;
    if(isTrial)ui.deck?.landscape(0);
    audio.suspend(false);audio.setMenu(false);audio.reset();runAudioUnlock=audio.start(trial);
    climate();ui.nodes['ghost-race'].disabled=ui.nodes.replay.disabled=true;begin.disabled=raceButton.disabled=restartButton.disabled=true;
    ui.deck?.warming();
    description.textContent='Preparing the trail…';multiChrome();requestFrame();
  }
  function beginPreparedRun(){
    ui.nodes['ghost-race'].disabled=ui.nodes.replay.disabled=false;begin.disabled=raceButton.disabled=restartButton.disabled=false;
    if(!transition('prepared'))return;
    course.staging?.ahead(course.layer,state.z);
    audio.setRun(true,trial);ui.show(mode);multiChrome();lastTime=0;
    if(session.view()[4]){pause();return;}
    const currentRoute=route;
    void runAudioUnlock.then(async ok=>{
      if(!ok)return;
      ui.setAudioStarted();
      await audio.startClipReady;
      if(mode==='playing'&&route===currentRoute)audio.hit('start',.48);
    });
  }
  function menu(){
    if(!sim||!course)return;
    if(!transition('home'))return;
    capture=ghost=ghostPose=pace=null;
    sim=classic;wild?.begin(false);
    releaseLaunch();
    multi?.leaveRun();multiRiders=[];book.save();journey=null;seed=newSeed();route=trailhead(seed);
    sim.start_segment(0,0,0,RIDE_MIN_SPEED,0,0);course.reset(route);clearCourseState();
    audio.suspend(false);audio.reset();audio.setMenu(true);climate();ui.show(mode);multiChrome();
    ui.deck?.trail(book);
    ui.nodes['ghost-race'].disabled=ui.nodes.replay.disabled=true;begin.disabled=raceButton.disabled=true;restartButton.disabled=false;requestFrame();
  }
  function pause(){
    if(mode!=='playing')return;
    if(!transition('pause')){clearInput();return;}
    book.save();clearInput();audio.suspend(true);world.dataset.musicPlaying='false';
    ui.show(mode,{trial,distance:runDistance,time:runTime,depth:route.depth});multiChrome();needsFrame=true;lastTime=0;requestFrame();
  }
  function resume(){
    if(!transition('resume'))return;
    clearInput();audio.suspend(false);void audio.start().then(ok=>{if(ok)ui.setAudioStarted();});
    ui.show(mode);multiChrome();lastTime=0;requestFrame();
  }
  function finish(endless=false){
    if((!trial&&!endless)||!transition('finish'))return;
    if(multi?.run){
      clearInput();audio.update(.1,{speed:0,air:0,fall:0,rain:0,active:false});
      audio.setRun(false);audio.hit('finish');world.dataset.musicPlaying='false';
      ui.show(mode,{time:runTime,best:NaN,holes:openings,leaves,seed,depth:route.depth});multiChrome();
      ui.nodes.heading.textContent=trial?'Race finished':'Descent ended';
      if(!trial)ui.nodes.eyebrow.textContent='Endless results';
      ui.nodes.description.textContent=Math.floor(runDistance).toLocaleString()+' m ridden. Standings remain separate from solo records.';
      ui.nodes['primary-label'].textContent=multi.run.source==='bots'?'Race again':'Back to main menu';
      multi.onFinish(rivalState(true),status=>{
        if(mode==='finished'&&scoreReceipt){scoreReceipt.textContent=status;scoreReceipt.hidden=!status;}
        if(mode==='finished')ui.nodes.primary.disabled=status==='Saving public result…';
      });needsFrame=true;return;
    }
    // Keep only one timed-course record; endless generation never fills storage.
    const stored=fetchRecord();
    const matches=r=>r?.seed===seed&&r.edition===route.edition;
    let previous=matches(savedTrial)?savedTrial:null;
    if(matches(stored)&&(!previous||stored.time<previous.time||
       stored.time===previous.time&&stored.ghost&&!previous.ghost))previous=stored;
    const review=trialReview(pace,runTime,previous);
    savedTrial=pace.record(seed,runTime,previous);best=savedTrial.time;
    if(best===runTime&&!savedTrial.ghost){
      const trace=capture?.finish(savedTrial,ROUTE_END);
      if(trace&&TrialGhost.read({...savedTrial,ghost:trace},ROUTE_END))savedTrial.ghost=trace;
    }
    capture=ghost=ghostPose=null;
    // A full quota must not erase a best time or break a session rematch.
    if(!matches(stored)||stored.time!==savedTrial.time||!stored.ghost&&savedTrial.ghost||!stored.splits&&savedTrial.splits){
      try{storage?.setItem(TRIAL_RECORD_KEY,JSON.stringify(savedTrial));}catch{
        try{storage?.setItem(TRIAL_RECORD_KEY,JSON.stringify({...savedTrial,ghost:undefined}));}catch{}
      }
    }
    ui.setSavedTrail(savedTrial);
    clearInput();audio.update(.1,{speed:0,air:0,fall:0,rain:0,active:false});
    audio.setRun(false);audio.hit('finish');world.dataset.musicPlaying='false';
    ui.show(mode,{time:runTime,best,holes:openings,leaves,seed,depth:route.depth,review});needsFrame=true;
  }
  function detect(oldZ,oldX,wasAirborne){
    for(const [id,z] of seen)if(z<oldZ-14)seen.delete(id);
    if(state.hop>0)return;
    let cursor=0;
    while((cursor=sweep.next(contacts,cursor,oldZ,oldX,state,wasAirborne))){
      const o=contacts[cursor-1];
      if(seen.has(o.i))continue;
      const startZ=wasAirborne?state.z:oldZ,startX=wasAirborne?state.x:oldX;
      const entry=sweep.fraction();
      seen.set(o.i,o.z);
      const voice=biomeId(route,o.z);
      if(o.kind==='hole'){
        const lip={z:startZ+(state.z-startZ)*entry,x:startX+(state.x-startX)*entry};
        // Stop counting ground distance at the aperture, not past the rim.
        progress(2,state.z-lip.z);
        state.z=lip.z;state.x=lip.x;
        drop=carryBiome(shaftDrop(o,state,lip,course.layer.offset,route));
        drop.camera=course.lastCamera;
        course.enterHollow(o,state,lip);preview=null;
        audio.hit('hollow',clamp(state.speed/44,.32,.82),voice);
        break;
      }
      const id=UHazardKinds[o.kind];
      sim.event(id);readState();
      if(o.kind==='leaf'){progress(3);nextLeafRustle=state.z+8.5;}
      // A legacy slick patch keeps its existing race drag even without standing water.
      // Splash audio/particles now come from the visual waterline, not this event.
      if(o.kind!=='puddle'){
        audio.hit(o.kind==='branch'?'branch':'crunch',clamp(state.speed/34,.3,1),voice);
        course.burst(o.kind,state,0,o);
      }else if((atmosphere.pools??0)<.14){
        course.burst('slick',state,0,o);
        audio.hit('slick',clamp(state.speed/44,.18,.66),voice);
      }
    }
  }
  function landOnLower(land){
    const landingDrop=drop;
    const limit=progress(4,land.z);
    course.enterLower(landingDrop,land,limit);
    route=setRoute(course.layer.route);refreshContacts(route,land.z);
    sim.start_segment(land.z,land.x,land.vx,land.speed,trial?limit:0,land.rot);
    drop=null;preview=null;guideId=-1;seen.clear();readState();lastAir=0;nextLeafRustle=0;
    if(wild?.active)wild.landed();
    audio.hit('land',clamp(land.impact/19,.45,1));course.burst('land',state);uiClock=1;
  }
  function carryBiome(shaft){
    if(journey){
      // A mouth and its warm catch ramp share one immutable seed recipe.
      // Route columns change at a hollow, but its free-fall never earns distance.
      shaft.lower.biome=journey;
      if(route.expedition)UTraverse.enable(shaft.lower);
      shaft.lower.biomeOffset=Math.round((route.biomeOffset+shaft.mouth.z-15)/48)*48;
    }
    return shaft;
  }
  function targetPreview(){
    // Give the worker a head start at speed. Only geometry is prepared
    // early. The visible shaft and the real drop still use their own poses.
    const stage=route.expedition&&course.device.renderPass&&!course.device.lost&&course.staging;
    const range=stage?80+Math.max(48,state.speed*3.4):80;
    const target=contacts.find(o=>o.kind==='hole'&&o.z>state.z-3.8&&o.z-state.z<range&&!seen.has(o.i));
    if(!target){preview=null;return;}
    if(target.z-state.z>=80){
      preview=null;
      if(!stage.hasRamp(route,target.i))
        stage.prepareRamp(carryBiome(shaftDrop(target,state,{z:target.z,x:target.x},course.layer.offset,route)));
    }else if(preview?.mouth.i!==target.i)
      preview=carryBiome(shaftDrop(target,state,{z:target.z,x:target.x},course.layer.offset,route));
  }
  function tick(dt){
    const buttons=+active('right')|(+active('left')<<1)|(+active('slow')<<2)|(+active('fast')<<3);
    UBlood.check(UBlood.e.ub_input(axes.p,axes.n,buttons,touch.steer,touch.throttle));
    const values=axes.view(),steer=values[0],throttle=values[1];
    const startRoute=route,fromZ=state.z,fromX=state.x,wasClear=!drop&&state.hop<=0;
    const n=UBlood.check(UBlood.e.ub_slices(session.p,session.n,slices.p,slices.n,dt));
    for(let i=0;i<n&&mode==='playing';i++){
      const d=slices.view()[i],oldD=runDistance,oldT=runTime;
      let finished=false;
      if(drop){
        const z=drop.position[2];
        const land=stepShaft(drop,d,steer,throttle);
        progress(1,drop.position[2]-z,d);
        if(land)landOnLower(land);
      }else{
        const oldZ=state.z,oldX=state.x,oldTime=state.time,wasAirborne=state.hop>0;
        sim.step(d,routeSteering(state,steer),throttle);readState();
        progress(0,state.z-oldZ,state.time-oldTime);
        refreshContacts(route,state.z);
        if(!sim.get(6))detect(oldZ,oldX,wasAirborne);
        if(journey){
          const a=route.biomeOffset+oldZ,b=route.biomeOffset+state.z;
          const next=journey.credit(a,b);
          if(next!==null){biomeNotice={id:next,until:runTime+7.25};uiClock=1;}
        }
        const signals=sim.take_signals();
        if(wild?.active)wild.step(route,state,oldZ,signals,runTime);
        if((signals&1)&&!drop){
          course.bump=lastAir>.8?1:.5;audio.hit('land',lastAir>.8?1:clamp(state.speed/38,.3,.85));course.burst('land',state);lastAir=0;
        }
        if(state.hop>0)lastAir=Math.max(lastAir,state.hop);
        finished=!!(signals&2);
      }
      if(pace){
        pace.advance(oldD,runDistance,oldT,runTime);
        capture?.advance(oldD,runDistance,oldT,runTime,state,route,!!drop);
      }
      if(finished)finish();
    }
    climate();
    if(wild?.active&&mode==='playing')wild.update(route,state,drop,runTime,atmosphere,dt);
    if(mode==='playing'&&wasClear&&startRoute===route&&!drop&&state.hop<=0){
      const water=course.waterContact?.(fromZ,fromX,state,atmosphere)||0;
      if(water>0)audio.hit('splash',clamp(state.speed/37,.22,1)*(.18+.34*water));
    }
    const interior=drop?smooth(.20,4.7,drop.center[1]-drop.position[1]):0;
    const speed=drop?Math.hypot(drop.velocity[0],drop.velocity[2]):state.speed;
    if(mode==='playing'&&!drop&&state.hop<=0&&state.z>=nextLeafRustle&&onLeafBank(state.z,state.x)){
      audio.hit('crunch',.23+state.speed*.007);nextLeafRustle=state.z+8.5;
    }
    if(!drop)targetPreview();
    if(mode==='playing'&&!drop&&passageCue){
      const cue=passageCue.sample(route,contacts,state);
      if(cue)audio.passageApproach(cue.pan,cue.speed);
    }
    audio.update(dt,{speed,rain:atmosphere.rain,night:atmosphere.night,world:atmosphere.world,biomeSound:atmosphere.biomeSound,air:state.hop>0||drop?1:0,fall:interior,active:mode==='playing'});
    if(ghost)ghostPose=ghost.at(runTime,route,state,!!drop);
    uiClock+=dt;
    if(uiClock>=.08&&mode==='playing'){
      uiClock=0;
      const weather=atmosphere,here=trailBiome();
      const hud=ui.deck?.hudVisible??true,announcements=ui.deck?.announcements;
      world.dataset.biomeId=String(here);world.dataset.biomeUnlocked=String(book.count);
      world.dataset.biomeProgress=(book.meter[book.count-1]??0).toFixed(3);
      if(journey)journey.trim(route.biomeOffset+state.z);
      if(hud||announcements)ui.biomeReadout?.(journey&&!multi?.run?here:null,book,biomeNotice&&runTime<biomeNotice.until?biomeNotice.id:null);
      else if(journey&&!multi?.run)ui.deck?.landscape(here);
      world.dataset.rain=wet.toFixed(3);
      world.dataset.groundWetness=weather.ground.toFixed(3);
      world.dataset.poolWater=weather.pools.toFixed(3);
      world.dataset.visiblePools=String(course.visibleBasins??0);
      world.dataset.waterSprays=String(course.sprays??0);
      world.dataset.sprayBits=String(course.bits?.length??0);
      world.dataset.nextPool=course.nextBasin?.map(v=>v.toFixed(2)).join(',')||'';
      world.dataset.lateral=state.x.toFixed(2);
      world.dataset.sunlight=weather.opening.toFixed(2);
      world.dataset.cloudCover=weather.clouds.toFixed(2);
      world.dataset.skyPeriod=weather.period;
      world.dataset.trackChunks=String(course.layer.cells.size+(course.lower?.cells.size??0));
      world.dataset.readyChunks=String(course.readyThrough(course.layer,state.z)-Math.max(-1,Math.floor(state.z/SCENE_CHUNK)-1)+1);
      world.dataset.liveMeshes=String(course.device.stats.meshCount);
      world.dataset.liveLayers=course.lower?'2':'1';
      world.dataset.audioClips=String(audio.clips.size);
      world.dataset.musicPlaying=String(!!audio.musicSource&&audio.ctx?.state==='running'&&!audio.muted);
      // Progress, physics, the journal and spatial audio keep running.
      // Skip guide searches and text formatting while the display is hidden.
      if(!hud&&!announcements)return;
      const guide=announcements&&!drop?hollowReadout(contacts,state.z,state.x,speed,guideId):null;
      if(guide&&atmosphere.world){
        const hole=contacts.find(o=>o.i===guide.id);
        guide.mouth=uWorldAt(route,hole?.z??state.z).mouth;
      }
      guideId=guide?.id??-1;
      const split=announcements&&(pace?.at(runTime)||ghost?.lead(runDistance));
      ui.notes(guide,split||'',ghost?ghost.distance/ROUTE_END:null);
      if(!hud)return;
      const zone=drop?(weather.world?uWorldAt(route,drop.mouth.z).mouth:'Inside the hollow'):route.depth?'Lower trail · Level '+(route.depth+1):trial?'Time trial':'Endless descent';
      ui.update({progress:runDistance/ROUTE_END,speed,elapsed:runTime,location:zone,distance:runDistance,trial,period:weather.period,airLabel:weather.airLabel,skyIcon:weather.skyIcon});
    }
  }
  function frame(now){
    framePending=false;
    if(mode==='loading')return;
    // Never charge the last warm-up frame or a shader compile to a ride.
    const elapsed=lastTime&&mode!=='warming'?Math.max(0,(now-lastTime)/1000):1/60;
    const dt=Math.min(.25,elapsed);lastTime=now;
    if(flight){
      if(document.hidden)return;
      try{if(flight.draw(dt,elapsed)===false){lastTime=0;return;}}
      catch(error){console.error('Freecam',error);flight.exit();return;}
      if(flight)requestFrame();return;
    }
    if(mode==='warming'||(mode==='title'&&begin.disabled)){
      // Build the common material during trail preparation when the
      // selected route can change biome or starts outside the menu preset.
      const pass=course.device.renderPass;
      const order=journey?.epochs?.[0]?.order;
      const shared=mode==='warming'&&pass&&(multi?.run||order?.length>1||
        (order?.[0]??0)!==pass.home||(journey&&book.auto&&book.meter[0]>=450));
      if(shared&&(pass.companion==null||multi?.run||(order?.[0]??0)!==pass.home))pass.warmRegions?.();
      course.streamAround(course.layer,state.z,false,state.speed);
      if(!course.canStart(state.z)||(course.layer.last===null&&(mode==='title'||!multi?.run))){requestFrame();return;}
      if(mode==='warming'){
        // The shared shader covers future blends. A matching local program
        // is already complete and can draw the entire opening stretch while
        // the driver works on the shared variant. A race or unlike start
        // still needs its programs ready before the clock runs.
        const localStart=shared&&!multi?.run&&pass.local&&pass.api?.parallel&&
          pass.home===(order?.[0]??0)&&pass.local.linked;
        if(shared&&!localStart&&pass.preparingRegions){
          pass.preparingRegions.then(requestFrame);return;
        }
        if(launchDraw){
          launchDraw=false;
          if(pass&&!course.device.lost){
            course.settleScenery?.();
            course.draw(null,world.width,world.height,state,0,false,null,null,0,atmosphere,[],null);
            markLaunch();requestFrame();return;
          }
        }
        if(!multi?.run&&launchPending()){requestFrame();return}
        multi?.warmed();
        const delay=multi?.startDelay()||0;
        if(delay>0){description.textContent=multi.warmStatus();requestFrame();return;}
        course.settleScenery?.();
        beginPreparedRun();
      }
      else {
        if(pass?.preparingRegions&&route.menuBiome!==pass.home){
          pass.preparingRegions.then(requestFrame);return;
        }
        course.settleScenery?.();
        course.staging?.ahead(course.layer,0);
        ui.nodes['ghost-race'].disabled=ui.nodes.replay.disabled=false;
        begin.disabled=raceButton.disabled=false;beginLabel.textContent='Endless descent';multiChrome();
        if(ui.biomeDialog?.open)ui.deck?.refreshVisit();
      }
    }
    if(mode==='playing'){
      if(multi?.run)multiRiders=multi.riders(dt,rivalState(false));
      if(wild?.active)wild.adapt(elapsed,dt);
      tick(dt);
      if(multi?.run&&(uiClock===0||mode==='finished'))multi.render(rivalState(),multiRiders,mode==='finished');
    }else if(mode==='finished'&&multi?.run&&trial&&multi.advanceFinish){
      multi.advanceFinish(dt);
    }
    if(mode==='playing'){
      // A stable 30 Hz display is healthy. Lower the pixel budget only on sustained missed frames.
      // Let the GPU timer react first, then adjust the base scene budget.
      const adjusting=course?.device.renderPass?.scaleControl?.settling;
      const u=UBlood.quality,a=u.view();
      a[0]=slowTime;a[1]=headroomTime;a[2]=budget;
      const change=UBlood.check(UBlood.e.ub_budget(u.p,u.n,UBlood.tier?2:0,elapsed,dt,+!!adjusting)),b=u.view();
      slowTime=b[0];headroomTime=b[1];budget=b[2];
      if(change)resize();
    }
    if((mode==='playing'||needsFrame)&&course){
      course.draw(null,world.width,world.height,state,mode==='paused'?0:dt,mode==='title',drop,preview,runDistance,atmosphere,
        multi?.run?multi.visibleRiders(multiRiders,route,state.z):multiRiders,ghostPose);
      if(mode==='playing'&&wild?.active&&!drop)wild.tape.record(route,state,runTime,runDistance,course.lastCamera,course.clock,atmosphere?.eventSky);
      if(mode==='title'){
        if(!world.dataset.painted||launchFence?.layer!==course.layer)markLaunch();
        if(!world.dataset.painted){
          world.dataset.painted='true';
          if(course.device.renderPass?.warmRegions&&matchMedia('(pointer:fine)').matches&&(navigator.deviceMemory??8)>=8)
            setTimeout(()=>{if(window.requestIdleCallback)requestIdleCallback(warmGallery);else warmGallery();},2200);
        }
        if(Number.isFinite(course.ballColumn))ui.deck?.marker(course.ballColumn);
      }
      // Give automatic travel a head start on the next biome. A pinned
      // ride only needs the second shader if the rider opens the journal.
      const pass=course.device.renderPass;
      if(pass?.warmRegions&&(multi?.run||book.auto&&(pass.companion==null?
          book.count>1||book.meter[0]>=450:book.count>pass.companion&&book.meter[pass.companion]>=250)))
        pass.warmRegions();
      needsFrame=mode==='title'&&(course.layer.last===null||course.visualTransition);
    }
    if(mode==='playing'||mode==='warming'||needsFrame||(mode==='finished'&&trial&&multi?.finishPending())||(mode==='title'&&begin.disabled))requestFrame();
  }
  addEventListener('keydown',e=>{
    if(flight)return;
    if(document.querySelector?.('dialog[open]'))return;
    if(e.code==='Escape'&&!e.repeat&&!ui.biomeDialog?.open&&!multi?.el['multi-dialog']?.open){
      if(mode==='playing')pause();else if(mode==='paused')resume();return;
    }
    if((mode==='playing'||mode==='warming')&&keyMap[e.code]){e.preventDefault();inputs.add(e.code);}
  });
  addEventListener('keyup',e=>inputs.delete(e.code));
  function interrupted(){
    if(flight){flight.stop();lastTime=0;return;}
    if(mode==='warming'){transition('blur');clearInput();}else pause();
  }
  addEventListener('blur',interrupted);
  addEventListener('pagehide',()=>book.save());
  document.addEventListener('visibilitychange',()=>{
    if(flight){
      flight.stop();audio.suspend(document.hidden);lastTime=0;
      if(!document.hidden)requestFrame();
      return;
    }
    if(document.hidden){book.save();interrupted();}
    if(mode==='title'&&audio.ctx)audio.suspend(!!document.hidden);
  });
  addEventListener('resize',resize);
  async function boot(){
    raceButton.disabled=true;
    beginLabel.textContent='Preparing trail…';
    const graphics=UDevice.graphics(world);
    const survey=graphics.mode==='webgl2'&&!!globalThis.UBGPU&&!!globalThis.UBRenderPass;
    const loading=loadUnderboughImages(survey);
    seed=newSeed();
    // On the frontier the next unlock can be just a metre away. Compile
    // both sides of that first crossing into the opening colour program.
    // Read the existing rotation only. Progress still belongs to the ride.
    const first=book.order(seed)[0],upcoming=book.auto&&first===book.count-1&&book.count<BIOMES.length?book.count:null;
    const cancelPrime=UDevice.prime?.(graphics,first,globalThis.UNDERBOUGH_ASSETS,upcoming);
    try{
      const images=await loading;
      if(typeof uPassageDecoded==='function')uPassageDecoded(images);
      classic=sim=new UBlood.Rider();
      sim.start_segment(0,0,0,RIDE_MIN_SPEED,0,0);
      route=trailhead(seed);
      course=new SpatialCourse(seed,images,world,route.menuBiome,graphics);
    }finally{cancelPrime?.()}
    course.reducedMotion=reduceMotion();course.reset(route);readState();resize();
    if(ui.deck)course.setBall(ui.deck.ball());
    wild?.connect(course,ui,{motion:reduceMotion,mode:()=>mode,flight:()=>flight,
      replay:()=>openFlight(null,true),resume:()=>resume(),redraw:()=>{needsFrame=true;requestFrame()}});
    if(typeof UStage!=='undefined')course.staging=UStage.open(course);
    const programs=course.device.renderPass?.programsReady;
    if(programs){
      // Keep the title interactive during a cold shader compile. Initial
      // streaming is the same bounded work as the normal preparation frames.
      let waiting=true;
      programs.then(()=>{waiting=false;});
      while(waiting&&course.layer.last===null){
        course.streamAround(course.layer,state.z,false,state.speed);
        if(course.layer.last===null)await new Promise(resolve=>setTimeout(resolve,0));
      }
      if(course.layer.last!==null)course.staging?.ahead(course.layer,0);
      await programs;
    }
    if(book.order(seed)[0]!==route.menuBiome){route=trailhead(seed);course.reset(route);}
    world.dataset.renderer=course.device.mode;
    audio.setMenu(true);transition('home');climate();multiChrome();requestFrame();
  }
  boot().catch(err=>{
    ui.nodes.shell.dataset.failed='true';
    beginLabel.textContent='Unable to load';
    description.textContent='The trail could not load. Reopen the game in a browser with WebAssembly and graphics enabled.';
    console.error(err);
  });
})();
