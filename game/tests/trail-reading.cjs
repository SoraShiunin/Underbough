const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const src=n=>fs.readFileSync(path.join(__dirname,'../src',n),'utf8');
const lib=require('./blood-host.cjs').context({check:assert});
vm.runInContext(src('trail-reading.js'),lib);
vm.runInContext(`
  for(const raw of ['null','{','{"seed":-1,"time":15}','{"seed":4294967296,"time":1}','{"seed":1,"time":0}']){
    check.equal(readTrialRecord({getItem:()=>raw},1100),null);
  }
  check.equal(readTrialRecord({getItem(){throw Error()}},1100),null);
  const old=readTrialRecord({getItem:()=>'{"seed":0,"time":51}'},1100);
  check.equal(readTrialRecord({getItem:()=>'{"seed":0,"time":51,"edition":3}'},1100).edition,3);
  check.equal(readTrialRecord({getItem:()=>'{"seed":0,"time":51,"edition":4}'},1100),null);
  check.equal(new TrailPace(1100,{edition:2,splits:Array(10).fill(10)},3).reference,null);
  check.equal(old.seed,0);check.equal(old.splits,null);
  for(const splits of [[3],[10,9,8,7,6,5,4,3,2,1],Array(10).fill(60)]){
    check.equal(readTrialRecord({getItem:()=>JSON.stringify({seed:4294967295,time:52,splits})},1100).splits,null);
  }
  const pace=new TrailPace(1100,{splits:[12,20,29,39,50,59,70,81,91,101]});
  pace.advance(0,240,0,24);
  check.deepEqual(Array.from(pace.splits),[10,20]);check.equal(pace.at(20),'200 m · level with best');
  check.equal(pace.at(23.2),'');
  pace.advance(240,305,24,30.5);check.equal(pace.at(30.5),'300 m · 1.0 s behind');
  pace.advance(305,1120,30.5,112);
  check.equal(pace.splits.length,10,'bounded; no comparison against goal time as an extra split');
  check.equal(pace.record(0,110,old),old,'slower run must not displace legacy personal best');
  const quicker=pace.record(0,49,old);check.equal(quicker.time,49);
  const mouth={kind:'hole',i:2,z:100,x:-1.8,r:1.9,length:3};
  check.equal(hollowReadout([mouth],0,0,37),null);
  const a=hollowReadout([mouth],18,3.8,37);check.equal(a.side,'left');check(a.ball>a.hi);
  check.equal(hollowReadout([mouth],18,0,8),null,'slow runs receive cue later');
  check.equal(hollowReadout([mouth],18,0,8,a.id).id,2,'braking does not flicker a cue');
  check.equal(hollowReadout([mouth],101,0,37),null);
  check.equal(hollowReadout([{...mouth,x:1.8}],84,4.65,8).ball,100);
`,lib);

const html=src('game.html'),uiScript=html.match(/<script>([\s\S]*?)<\/script>/)[1];
const makeNode=()=>({dataset:{},hidden:false,disabled:false,textContent:'',classList:{toggle(){}},style:{setProperty(k,v){this[k]=v;}},
  attrs:new Map(),events:new Map(),addEventListener(k,v){this.events.set(k,v);},getAttribute(k){return this.attrs.get(k);},
  setAttribute(k,v){this.attrs.set(k,v);},removeAttribute(k){this.attrs.delete(k);},focus(){},contains(){return false;},children:[],append(...items){this.children.push(...items);},replaceChildren(){this.children.length=0;}});
async function page(saved,seed=70311){
  const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(([,id])=>[id,makeNode()]));
  const stick=nodes['steer-stick'];
  nodes.touch.querySelector=()=>stick;
  stick.getBoundingClientRect=()=>({left:20,top:700,width:120,height:120});
  const prefs=saved.prefs??=new Map();
  const localStorage={getItem:k=>k==='underbough.trial.v2'?saved.value||null:prefs.get(k)||null,
    setItem:(k,v)=>{if(k==='underbough.trial.v2'){saved.writes++;if(v.length>saved.quota)throw Error('Storage full');saved.value=v;}else prefs.set(k,v);}};
  let frame=null,now=100,events=new Map(),docEvents=new Map(),num=0,callbacks=0,warm=0;
  let audioRain,drawWeather,drawState,drawGhost,drawDrop,drawLayer;
  const c=require('./blood-host.cjs').context({innerWidth:390,innerHeight:844,devicePixelRatio:1,WebAssembly,atob,btoa,
    crypto:{getRandomValues(a){a[0]=seed+num++;return a;}},
    localStorage,console,requestAnimationFrame:cb=>{assert.equal(frame,null,'one outstanding animation frame');frame=cb;},checkAudioRain:v=>{audioRain=v;},checkDrawWeather:(v,s,g,d,l)=>{drawWeather=v;drawState={...s};drawGhost=g?{...g}:null;drawDrop=!!d;drawLayer=l;},warmReady:()=>warm<=0||!--warm,
    document:{getElementById:id=>nodes[id],hidden:false,createElement:()=>makeNode(),addEventListener:(k,fn)=>docEvents.set(k,fn)},
    addEventListener:(k,fn)=>events.set(k,fn),UDevice:{graphics:()=>({mode:'no-draw'})},loadUnderboughImages:async()=>({}),});
  c.window=c;
  // This fixture reads the optional lane guide and HUD. Explicitly enable
  // those user preferences while leaving the production defaults alone.
  const noop=()=>{};
  c.UnderboughInterface=()=>({announcements:true,hudVisible:true,trail:noop,
    journal:noop,browse:noop,landscape:noop,sound:noop,view:noop,warming:noop,
    reveal:noop,marker:noop,ball:noop,refreshVisit:noop});

  vm.runInContext(uiScript,c);
  for(const name of ['route','biomes','weather','spatial-trail','hollow-shaft','trail-reading','time-ghost'])vm.runInContext(src(name+'.js'),c);
  // Only graphics/audio output are mocked; shipping WASM, keyboard actions,
  // contacts, shaft motion, HUD, save/load, clock and completion all execute.
  vm.runInContext(`class ForestSound{constructor(){this.clips=new Map()}start(){return Promise.resolve(false)}reset(){} mute(){} suspend(){} setMenu(){} setRun(){} hit(){} update(_dt,data){checkAudioRain(data.rain);}}
  class SpatialCourse{constructor(){this.device={mode:'no-draw',stats:{meshCount:0}}}setBall(){}reset(r){this.layer={cells:new Map(),offset:[0,0,0],route:r,last:0};}streamAround(){}canStart(){return warmReady();} draw(...args){checkDrawWeather(args[9],args[3],args[11],args[6],this.layer.route);}readyThrough(){return 1;}burst(){}enterHollow(){}enterLower(d,s,limit){d.lower.limit=limit;d.lower.window=null;this.reset(d.lower);this.layer.offset=d.below;}}`,c);
  if(saved.multiplayer){
    nodes['multi-track'].parentElement=makeNode();nodes['multi-tabs'].querySelectorAll=()=>[];
    nodes['multi-track'].value='trial';nodes['multi-level'].value='standard';
    nodes['multi-dialog'].showModal=function(){this.open=true;};
    nodes['multi-dialog'].close=function(){this.open=false;};
    c.clearTimeout=clearTimeout;
    // Both halves of this fixture need the same seed, even at a day rollover.
    c.Date=class extends Date{constructor(...a){super(...(a.length?a:['2026-10-04T12:00:00Z']));}};
    for(const name of ['multi-bots','multi-daily','multi'])vm.runInContext(src(name+'.js'),c);
  }
  vm.runInContext(src('main.js'),c);
  for(let i=0;i<200&&!frame;i++)await new Promise(r=>setTimeout(r,5));
  assert(frame);const step=(ms=1000/60)=>{now+=ms;if(frame){const f=frame;frame=null;callbacks++;f(now);}};step();
  const click=id=>{assert(!nodes[id].disabled&&!nodes[id].hidden,id+' must be available');nodes[id].events.get('click')();step();};
  const key=(k,down)=>events.get(down?'keydown':'keyup')({code:k,repeat:false,preventDefault(){}});
  const drag=(event,x,y)=>{
    const callback=(event==='pointerdown'?nodes.touch.events:events).get(event);
    callback({pointerId:1,button:0,target:nodes.touch,clientX:x,clientY:y,preventDefault(){}});
  };
  return {nodes,step,click,key,drag,state:()=>drawState,ghost:()=>drawGhost,drop:()=>drawDrop,layer:()=>drawLayer,
      prefs,freeze:n=>{warm=n;},hidden:v=>{c.document.hidden=v;docEvents.get('visibilitychange')();},
      blur:()=>events.get('blur')(),rain:()=>({audio:audioRain,draw:drawWeather?.rain}),atmosphere:()=>drawWeather,callbacks:()=>callbacks,resize:()=>{c.innerWidth-=10;events.get('resize')();}
  };
}
async function run(){
 // Use the real page controls and WASM, not a second speed integration.
 const mobile=await page({value:null,writes:0});
 mobile.click('primary');
 for(let i=0;i<30;i++)mobile.step();
 assert.equal(mobile.nodes.touch.hidden,false,'phone-size gameplay accepts a steering gesture');
 mobile.drag('pointerdown',80,760);
 mobile.drag('pointermove',80,724);
 for(let i=0;i<170;i++)mobile.step();
 assert(mobile.state().speed>30,'joystick up accelerates in shipping WASM');
 mobile.drag('pointermove',80,796);
 for(let i=0;i<170;i++)mobile.step();
 assert(mobile.state().speed<14,'joystick down brakes in shipping WASM');
 const before=mobile.state();
 mobile.drag('pointermove',108,732);
 for(let i=0;i<55;i++)mobile.step();
 assert(mobile.state().x>before.x+.55&&mobile.state().speed>before.speed+2,'joystick diagonal steers and accelerates at once');
 mobile.click('pause');
 assert.equal(mobile.nodes.touch.hidden,true);
 assert.equal(mobile.nodes['steer-stick'].style['--travel-y'],'0.0px','pause resets the joystick even with the finger still down');
 mobile.click('primary');
 for(let i=0;i<150;i++)mobile.step();
 assert(mobile.state().speed<=20.5,'resume cannot inherit acceleration');
 console.log('Phone-size page: one joystick accelerated, braked, and steered diagonally in real WASM; pause cleared the held input.');
 const saved={value:JSON.stringify({seed:70311,time:90}),writes:0};
 let p=await page(saved);assert.equal(p.nodes.replay.hidden,false);
 p.click('replay');p.key('ArrowUp',true);let guided=false,below=false;
 for(let f=0;f<12000&&p.nodes.shell.dataset.view==='playing';f++){p.step();guided||=!p.nodes['trail-guide'].hidden;below||=p.nodes.place.textContent.includes('Lower trail');}
 assert(guided&&below);assert.equal(p.nodes.shell.dataset.view,'finished');
 let r=JSON.parse(saved.value);assert.equal(r.seed,70311);assert.equal(r.edition,1,'legacy saved race preserves the old lower route');assert(r.time<90);assert.equal(r.splits.length,10);
 assert(r.splits.every((n,i)=>n>0&&n<r.time&&(!i||n>r.splits[i-1])));
 const original=saved.value;
 p=await page(saved,747000);p.click('replay');let split=false;
 for(let f=0;f<12000&&p.nodes.shell.dataset.view==='playing';f++){p.step();split||=p.nodes['pace-note'].textContent.includes('behind');}
 assert(split,'distinct pace compared at equal distances after reload');assert.equal(saved.value,original,'slower replay keeps record');
 p.click('return-menu');p.click('race');let mismatched=false;
 for(let f=0;f<1500&&p.nodes.shell.dataset.view==='playing';f++){p.step();mismatched||=!!p.nodes['pace-note'].textContent;}
 assert(!mismatched,'no split imported onto a new seed');
 const writes=saved.writes;p=await page(saved);p.click('primary');for(let i=0;i<5000;i++)p.step();
 assert.equal(p.nodes.shell.dataset.view,'playing');assert.equal(p.nodes.route.hidden,true);assert.equal(saved.writes,writes,'endless never writes trial records');
 // Menu and finish do not need a permanent requestAnimationFrame heartbeat.
 p=await page({value:null,writes:0});
 let idle=p.callbacks();for(let i=0;i<300;i++)p.step();
 assert.equal(p.callbacks(),idle,'title stays asleep when its complete frame is ready');
 p.freeze(7);p.click('race');p.key('ArrowUp',true);for(let i=0;i<180;i++)p.step(); // launch from 8 m/s
 assert(parseInt(p.nodes.speed.textContent)>30,'holding faster during warm-up must affect the run');
 p.hidden(true);p.step();assert.equal(p.nodes.shell.dataset.view,'paused');
 const description=p.nodes.description.textContent;
 assert.match(description,/^Time trial · [1-9][0-9]* m · 0:0[1-9]$/);
 idle=p.callbacks();for(let i=0;i<300;i++)p.step();assert.equal(p.callbacks(),idle);
 assert.equal(p.nodes.description.textContent,description,'paused motion and elapsed time stay frozen');
 p.resize();p.step();assert.equal(p.callbacks(),idle+1,'resizing paused scene paints exactly once');
 p.hidden(false);p.click('primary');for(let i=0;i<190;i++)p.step();
 assert(parseInt(p.nodes.speed.textContent)<=20,'resume clears held inputs');
 p.click('pause');p.freeze(7);p.click('secondary');p.blur();for(let i=0;i<20;i++)p.step();
 assert.equal(p.nodes.shell.dataset.view,'paused','tab switch during preparation cannot start unattended');
 assert.match(p.nodes.description.textContent,/^Time trial · 0 m · 0:00$/);
 p.click('primary');p.key('ArrowRight',true);p.key('ArrowUp',true);
 for(let i=0;i<650;i++)p.step();
 assert.equal(p.nodes.place.textContent,'Time trial','holding wide bypasses the opening');
 assert(parseInt(p.nodes.distance.textContent)<970);
 p.key('ArrowRight',false);
 for(let i=0;i<8000&&p.nodes.shell.dataset.view==='playing';i++)p.step();
 assert.equal(p.nodes.shell.dataset.view,'finished');
 idle=p.callbacks();for(let i=0;i<300;i++)p.step();assert.equal(p.callbacks(),idle);
 p.click('primary');assert.equal(p.nodes.shell.dataset.view,'playing','finished screen wakes for same-seed retry');
 // Compare actual same-input runs, with different geometry only after the first drop.
 const counts={edition1:[],edition2:[],edition3:[]};
 for(const seed of [17,93411,70311,65491,129033,84421,417,736194]){
   for(const edition of [1,2,3]){
     const rec={value:JSON.stringify({seed,edition,time:200}),writes:0};
     const q=await page(rec);q.click('replay');
     for(let f=0;f<14000&&q.nodes.shell.dataset.view==='playing';f++)q.step();
     assert.equal(q.nodes.shell.dataset.view,'finished');
     assert.equal(q.atmosphere().period,'Daylight');assert.equal(q.atmosphere().rain,0);
     const stats=Object.fromEntries(q.nodes.results.children.map(g=>g.children.map(el=>el.textContent)));
     counts['edition'+edition].push(Number(stats['Hollows taken']));
     assert.equal(JSON.parse(rec.value).edition,edition);
   }
 }
 assert.deepEqual(counts.edition1,[9,9,9,9,9,9,9,10],'legacy edition 1 replays identically');
 // Locked to the production 8 m/s default. See replay-trials.cjs for byte-for-byte reference comparison.
 assert.deepEqual(counts.edition2,[6,7,5,3,4,6,2,3],'legacy edition 2 replays identically');
 assert(counts.edition3.every(v=>v<=1),'staying neutral must not force the player down repeated shafts');
 console.log('Hands-off 1,100 m trials across eight matching seeds:',counts);
 // Aim using only the actual lane guide exposed to players, not internal game state.
 const aimed=[];
 for(const seed of [17,93411,70311,65491,129033,84421,417,736194]){
   const rec={value:JSON.stringify({seed,edition:3,time:250}),writes:0};
   const q=await page(rec);q.click('replay');let down=null;
   for(let f=0;f<14000&&q.nodes.shell.dataset.view==='playing';f++){
     const showing=!q.nodes['trail-guide'].hidden,lane=q.nodes['lane-guide'].style;
     let axis=null;
     if(showing){
       const delta=parseFloat(lane['--left'])+parseFloat(lane['--width'])/2-parseFloat(lane['--ball']);
       axis=delta>2?'ArrowRight':delta< -2?'ArrowLeft':null;
     }
     if(axis!==down){if(down)q.key(down,false);if(axis)q.key(axis,true);down=axis;}
     q.step();
   }
   assert.equal(q.nodes.shell.dataset.view,'finished','deliberate drops must not strand the run');
   const stats=Object.fromEntries(q.nodes.results.children.map(g=>g.children.map(el=>el.textContent)));
   const holes=Number(stats['Hollows taken']);assert(holes===1||holes===2,'following the guide should discover only 1–2 optional hollows: '+seed+' '+holes);
   aimed.push(holes);
   const record=JSON.parse(rec.value);
   assert.equal(record.edition,3);assert.equal(record.splits.length,10);
   assert.equal(record.seed,seed);
 }
 console.log('Aiming with the visible guide across the same eight v3 trials:',aimed);
 // Test the production run clock across a long idle pause, several full storms
 // and actual hollow transitions. Rain must never follow the lower route seed.
 p=await page({value:null,writes:0},70311);p.click('primary');
 for(let i=0;i<60*121;i++)p.step();
 assert.equal(p.rain().draw,0);
 p.hidden(true);p.step();
 const frozen=p.nodes.description.textContent, pausedSky=p.atmosphere();
 assert.equal(pausedSky.period,'Night','after 121 active seconds the endless route is moonlit');
 for(let i=0;i<60*208;i++)p.step();
 assert.equal(p.nodes.description.textContent,frozen);
 assert.equal(p.atmosphere(),pausedSky);
 assert.equal(p.rain().draw,0);
 p.hidden(false);p.click('primary');
 let wetStart=null,wetEnd=null,wetAgain=false; const finishFrame=60*300;
 for(let f=0;f<finishFrame;f++){
   p.step();
   const wet=p.rain().draw;
   assert.equal(wet,p.rain().audio,'one authoritative per-frame rain value');
   if(wetStart===null&&wet>0)wetStart=f/60+121;
   if(wetStart!==null&&wetEnd===null&&wet===0)wetEnd=f/60+121;
   if(wetEnd!==null&&wet>.10){wetAgain=true;break;}
 }
 assert(wetStart>=156&&wetStart<=177&&wetEnd-wetStart>=37-.1);
 assert(wetAgain,'storms continue in a long ride');
 p.click('pause');
 assert(p.rain().draw>.10,'paused scenery freezes the storm rather than clearing it');
 const wetWhenPaused=p.rain().draw;
 p.click('motion');assert.equal(p.rain().draw,wetWhenPaused);assert.equal(p.atmosphere().cloudTime,0);
 assert.equal(p.nodes.shell.dataset.motion,'reduced');
 p.click('return-menu');assert.equal(p.rain().draw,0,'a new route preview must not inherit rain from the last run');
 let transitionedWet=false;
 for(const seed of [17,93411,70311,65491,129033,84421,417,736194,99,66,771,5149]){
   const q=await page({value:null,writes:0},seed);q.click('primary');q.key('ArrowDown',true);
   let down=null,previous=0;
   for(let f=0;f<60*233;f++){
     const showing=!q.nodes['trail-guide'].hidden,lane=q.nodes['lane-guide'].style;
     let axis=null;
     if(showing){
       const delta=parseFloat(lane['--left'])+parseFloat(lane['--width'])/2-parseFloat(lane['--ball']);
       axis=delta>2?'ArrowRight':delta< -2?'ArrowLeft':null;
     }
     if(axis!==down){if(down)q.key(down,false);if(axis)q.key(axis,true);down=axis;}
     const priorPlace=q.nodes.place.textContent;
     q.step();
     const wet=q.rain().draw,place=q.nodes.place.textContent;
     if(previous>.10&&place!==priorPlace&&(place.includes('Lower trail')||priorPlace.includes('Inside the hollow'))){
       assert(Math.abs(previous-wet)<.008,'route swap must not reset ongoing rain');
       transitionedWet=true;
     }
     previous=wet;
   }
   if(transitionedWet)break;
 }
 assert(transitionedWet,'a weathered landing exercised the full production run loop');
 // The production controls and exact WASM meter drive persistent unlocks.
 const ref={value:original,writes:0};
 p=await page(ref,247739);
 p.click('primary');p.key('ArrowUp',true);let beforeUnlock=0;
 for(let f=0;f<5000&&p.nodes.world.dataset.biomeUnlocked!=='2';f++){
   p.step();beforeUnlock=Number(p.nodes.world.dataset.biomeProgress||0);
 }
 assert.equal(p.nodes.world.dataset.biomeUnlocked,'2');
 assert.equal(p.nodes.world.dataset.biomeId,'0','unlock does not repopulate geometry around the ball');
 for(let f=0;f<5000&&p.nodes.world.dataset.biomeId!=='1';f++)p.step();
 assert.equal(p.nodes.world.dataset.biomeId,'1','safe streamed transition into Fern Basin');
 p.click('pause');
 const froze=p.nodes.world.dataset.biomeProgress;
 for(let f=0;f<900;f++)p.step();
 assert.equal(p.nodes.world.dataset.biomeProgress,froze,'pause never earns biome distance');
 p.click('primary');p.key('ArrowUp',true);
 for(let f=0;f<5000&&p.nodes.world.dataset.biomeUnlocked!=='3';f++)p.step();
 assert.equal(p.nodes.world.dataset.biomeUnlocked,'3');
 p.click('pause');
 const savedBiomes=ref.prefs.get('underbough.biomes.v1');
 assert.equal(JSON.parse(savedBiomes).count,3);
 p=await page(ref,179661);
 p.click('primary');
 assert.equal(p.nodes.world.dataset.biomeId,'2','following Endless ride starts in latest enabled biome');
 p=await page(ref,179661);p.click('race');p.key('ArrowUp',true);
 for(let f=0;f<9000&&p.nodes.shell.dataset.view==='playing';f++)p.step();
 assert.equal(p.nodes.shell.dataset.view,'finished');
 assert.equal(p.nodes.world.dataset.biomeId,'0','Time Trial is not restyled by the local biome save');
 assert.equal(p.prefs.get('underbough.biomes.v1'),savedBiomes,'Time Trial cannot earn biome progress');
 // Center on a naturally generated opening twice with exact seeded inputs.
 // Use the first run's credited contact distance to set the second run at
 // 999.9 on entry, quantized only to the same HUD precision as recording.
 async function guidedBiomeDrop(seed,preset=0){
   const key='underbough.biomes.v1',ref={value:null,writes:0,prefs:new Map()};
   if(preset)ref.prefs.set(key,JSON.stringify({count:1,meter:[preset]}));
   const q=await page(ref,seed);q.click('primary');q.key('ArrowDown',true);
   let steer=null;
   for(let f=0;f<60*95;f++){
     const showing=!q.nodes['trail-guide'].hidden,lane=q.nodes['lane-guide'].style;
     let axis=null;
     if(showing){
       const delta=parseFloat(lane['--left'])+parseFloat(lane['--width'])/2-parseFloat(lane['--ball']);
       axis=delta>2?'ArrowRight':delta< -2?'ArrowLeft':null;
     }
     if(axis!==steer){if(steer)q.key(steer,false);if(axis)q.key(axis,true);steer=axis;}
     q.step();
     if(q.nodes.place.textContent.includes('Inside the hollow')){
       const w=q.nodes.world.dataset;
       return {ref,q,meter:Number(w.biomeProgress),count:w.biomeUnlocked};
     }
   }
   return null;
 }
 let control=null,contactSeed;
 for(const seed of [17,93411,70311,65491,129033,84421,417,736194,99,66,771,5149]){
   control=await guidedBiomeDrop(seed);if(control&&control.meter>50&&control.meter<1000){contactSeed=seed;break;}
 }
 assert(contactSeed,'a production input path enters an early natural hollow');
 const belowThreshold=await guidedBiomeDrop(contactSeed,1000-control.meter-.1);
 const ride=belowThreshold.q,wd=ride.nodes.world.dataset;
 assert(Math.abs(belowThreshold.meter-999.9)<.003,'real lip contact leaves 0.1 m to unlock');
 assert.equal(belowThreshold.count,'1');let suspended=0;
 for(let f=0;f<550&&ride.nodes.place.textContent.includes('Inside the hollow');f++){
   const was=wd.biomeProgress;ride.step();
   if(ride.nodes.place.textContent.includes('Inside the hollow')){
     assert.equal(wd.biomeProgress,was,'shaft travel earns no biome credit');assert.equal(wd.biomeUnlocked,'1');
     suspended++;
   }
 }
 assert(suspended>30,'real shaft fall was witnessed, not skipped');
 for(let f=0;f<65&&wd.biomeUnlocked!=='2';f++)ride.step();
 assert.equal(wd.biomeUnlocked,'2','grounded ride after landing earns the final 0.1 m');
 assert.equal(wd.biomeId,'0','the lower route is still Redwood while Fern Basin prepares ahead');
 ride.click('pause');
 const thresholdSave=JSON.parse(belowThreshold.ref.prefs.get('underbough.biomes.v1'));
 assert.equal(thresholdSave.count,2);assert.equal(thresholdSave.meter[0],1000);
 assert.equal(thresholdSave.meter[1],0,'no duplicate or early credit');
 const returning=await page(belowThreshold.ref,contactSeed);
 returning.click('primary');
 assert.equal(returning.nodes.world.dataset.biomeId,'1','unlock remains after reload');
 const aboveThreshold=await guidedBiomeDrop(contactSeed,1000-control.meter+.1);
 assert.equal(aboveThreshold.count,'2','the final grounded move into the lip can unlock before the fall');
 assert.equal(aboveThreshold.q.nodes.world.dataset.biomeId,'0','a simultaneous unlock cannot restyle the mouth or catch ramp');
 console.log('Natural hollow lip at 999.9: no credit in shaft, exactly one unlock after landing, delayed ecology, successful save/reload; a threshold on the grounded lip unlocks safely too.');
 console.log('Production Endless unlock, neutral preload interval, pause, two-biome chain, reload, and time-trial isolation passed.');
 console.log('Live run clock: no weather advances during a 208 s pause; both renderer and audio receive the identical envelope through full storms and a wet landing.');
 console.log('UI wake/sleep, warm-up input, interrupted launch, finish retry, pause/resume, resize, and upper-trail bypass passed.');
 console.log('Replay, legacy and corrupt storage, same-seed splits through real WASM/shaft simulation, fresh courses, bounded progress and untouched endless mode passed.');
}
module.exports={page};
if(require.main===module)run().catch(e=>{console.error(e);process.exitCode=1;});
