/* Real game clock, controls, storage and WebAssembly; no browser shortcuts.
 * Trails are captured on completion and only shown after the explicit opt-in. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=require('./blood-host.cjs').context({check:assert,atob,btoa,console});
for(const f of ['route','trail-reading','time-ghost','spatial-renderer','spatial-hero']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8'),ctx,{filename:f});
}
const {page}=require('./trail-reading.cjs');
function tests(){
  const capture=new TrialCapture(0),route={depth:0,seed:0,edition:3},s={x:0,hop:0,z:0};
  const r={time:180,seed:0,edition:3,splits:Array.from({length:10},(_,i)=>(i+1)*16)};
  s.z=1100;
  capture.advance(0,1100,0,r.time,s,route,false);
  r.ghost=capture.finish(r,1100);
  check.equal(r.ghost.path.length,23048);
  check(JSON.stringify(r).length<24000);
  const old=JSON.stringify(r);
  const read=o=>readTrialRecord({getItem:()=>JSON.stringify(o)},1100);
  check.deepEqual(read(r),r);
  check(!TrialGhost.read(r,1099));
  check(!read({...r,seed:1}).ghost);
  check(!read({...r,edition:1}).ghost);
  check(!read({...r,time:r.time-.001}).ghost);
  const valid=TrialGhost.read(r,1100);check(valid);
  check(!valid.at(12,{...route,seed:1},{...s,z:64},false));
  check(!valid.at(12,{...route,edition:2},{...s,z:64},false));
  check(!valid.at(12,route,{...s,z:64},true));
  check(!valid.at(12,route,{...s,z:0},false));
  check(!valid.at(12,route,{...s,z:110},false));
  check(!valid.at(12,route,{...s,z:12*1100/180},false));
  const pose=valid.at(12,route,{...s,z:64},false);check(pose);
  check(Math.abs(pose.z-12*1100/180)<.011);
  check.equal(pose,valid.at(12.1,route,{...s,z:66},false));
  check.equal(valid.at(180,route,s,false),null);
  check.equal(valid.distance,1100);
  for(const entry of [null,1,{},[1],{path:'bad'},{...r.ghost,v:2},{...r.ghost,path:'A'.repeat(24008)},
    {...r.ghost,layers:[[0,0],[1,NaN]]},{...r.ghost,layers:[[0,-.01]]},
    {...r.ghost,layers:Array.from({length:17},(_,i)=>[i,i])}]){
    const c=read({...r,ghost:entry});
    check(c&&c.time===180&&c.splits.length===10&&!c.ghost,'retains record when the optional trace cannot be used');
  }
  for(const [offset,bad] of [[0,1],[9,47],[10,250],[11,128],[11,1],[17,255],[623,3]]){
    const raw=atob(r.ghost.path),path=btoa(raw.slice(0,offset)+String.fromCharCode(bad)+raw.slice(offset+1));
    const stamp=ghostStamp(r,1100,r.ghost.layers,path);
    if(path!==r.ghost.path)check(!read({...r,ghost:{...r.ghost,path,stamp}}).ghost);
  }
  check.equal(JSON.stringify(r),old,'reading never mutates the saved record');
  capture.advance(1100,1100,180,180.09,s,route,false);
  check(!capture.finish({...r,time:180.09},1100));check(!capture.data);
  const hero=uHeroMesh(),echo=uPacerMesh();
  check(echo.triangles<600&&echo.triangles<hero.triangles/5);
  check(echo.vertices.every(Number.isFinite));
  for(let i=0;i<echo.vertices.length;i+=12){
    check(Math.abs(Math.hypot(...echo.vertices.slice(i,i+3))-.6)<1e-8);
    check(Math.abs(Math.hypot(...echo.vertices.slice(i+3,i+6))-1)<1e-8);
  }
  console.log('Validated record/seed/edition/time/replay rejection, 180 s cap, reused playback sample, '+echo.triangles+' vs '+hero.triangles+' triangles.');
}
vm.runInContext('('+tests.toString()+')()',ctx);
const go=async()=>{
  const seed=70311;
  const keys=(q,k)=>q.key('Arrow'+k,true);
  const checkReview=q=>{
    const rows=q.nodes['split-rows'].children;
    assert.equal(rows.length,11);assert.equal(rows.at(-1).children[0].textContent,'1000–1100');
    const hundredths=(i)=>rows.reduce((n,r)=>n+Math.round(Number(r.children[i].textContent.replace('−','-'))*100),0);
    if(rows[0].children.length===4)assert.equal(hundredths(1)-hundredths(2),hundredths(3));
  };
  const full=(q,ms=1000/60)=>{
    let f=0;while(q.nodes.shell.dataset.view==='playing'&&f++<15000)q.step(ms);
    assert.equal(q.nodes.shell.dataset.view,'finished');
    return f;
  };
  const store={value:null,writes:0};
  let q=await page(store,seed);
  assert(q.nodes['ghost-race'].hidden);
  assert.equal(q.nodes['trial-caption'].textContent,'1,100 m');
  q.click('race');keys(q,'Up');keys(q,'Right');
  const frames=[];
  while(q.nodes.shell.dataset.view==='playing'&&frames.length<6000){
    if(frames.length===31)q.key('ArrowRight',false); // cross a raised bough
    q.step();frames.push(q.state());assert(!q.ghost());
  }
  assert.equal(q.nodes.shell.dataset.view,'finished');
  const first=store.value,r=JSON.parse(first);
  assert(r.ghost&&r.ghost.path.length<4800);assert.equal(r.seed,seed+1);
  assert(!q.nodes['ghost-race'].hidden);
  checkReview(q);
  assert.equal(q.nodes['trial-caption'].textContent,'New · 1,100 m');
  q.click('return-menu');assert(!q.nodes['ghost-race'].hidden);assert(q.nodes['split-review'].hidden);
  q.click('replay');for(let i=0;i<150;i++){q.step();assert(!q.ghost());assert(q.nodes['ghost-mark'].hidden);}
  q.click('pause');q.click('return-menu');
  q=await page(store,seed+345);
  q.click('ghost-race');
  let seen=0,air=0,maxZ=0,maxX=0,maxHop=0;
  for(let i=0;i<frames.length;i++){
    q.step();const g=q.ghost();
    if(!g)continue;
    assert(!q.drop());seen++;if(g.hop>.02)air++;
    assert(g.alpha>0&&g.alpha<=.53);
    maxZ=Math.max(maxZ,Math.abs(g.z-frames[i].z));
    maxX=Math.max(maxX,Math.abs(g.x-frames[i].x));
    maxHop=Math.max(maxHop,Math.abs(g.hop-frames[i].hop));
  }
  assert(seen>100&&air>30&&maxZ<.025&&maxX<.015&&maxHop<.03);
  full(q);checkReview(q);assert.equal(store.value,first,'slower rematch cannot displace the faster ghost');
  assert.match(q.nodes.description.textContent,/behind/);
  assert.match(q.nodes['split-tip'].textContent,/Lost [0-9.]+ s at/);
  console.log('Opt-in real WASM rematch: '+seen+' visible frames. Max longitudinal/lateral/vertical errors (m):',maxZ.toFixed(5),maxX.toFixed(5),maxHop.toFixed(5));
  assert.equal(store.writes,1,'slower rematches skip the storage write');
  q.nodes.menu.scrollTop=243;
  q.click('ghost-race');for(let i=0;i<110;i++)q.step();
  assert(q.ghost());q.click('pause');
  assert.equal(q.nodes.menu.scrollTop,0);
  const frozen=q.ghost();for(let i=0;i<100;i++)q.step(250);
  assert.deepEqual(q.ghost(),frozen);
  q.click('secondary');for(let i=0;i<100;i++)q.step();
  assert(q.ghost(),'Restart preserves the active chase');
  q.click('pause');q.click('return-menu');q.click('primary');
  for(let i=0;i<120;i++){q.step();assert(!q.ghost());assert(q.nodes['ghost-mark'].hidden);}
  assert.equal(store.value,first,'Endless has no ghost or trial writes');
  q.click('pause');q.click('return-menu');q.click('race');
  for(let i=0;i<120;i++){q.step();assert(!q.ghost());assert(q.nodes['ghost-mark'].hidden);}
  assert.equal(store.value,first,'abandoned trials never replace a saved ghost');
  const slow={value:null,writes:0};
  q=await page(slow);q.click('race');keys(q,'Down');full(q,250);
  const slowRec=JSON.parse(slow.value);
  assert(slowRec.time>137);assert.equal(slowRec.ghost.path.length,(Math.ceil(slowRec.time*16)+1)*8);
  q=await page(slow);q.click('ghost-race');keys(q,'Up');full(q,250);
  assert.match(q.nodes.description.textContent,/New best/);checkReview(q);
  assert(JSON.parse(slow.value).time<32);
  console.log('4 fps release simulation: '+slowRec.time.toFixed(2)+' s run, '+slowRec.ghost.path.length+' ASCII path chars. Pause, restart, return, + best replacement passed.');
  for(const quota of [0,800]){
    const limited={value:null,writes:0,quota};
    q=await page(limited);q.click('race');keys(q,'Up');full(q);
    assert(!q.nodes['ghost-race'].hidden);
    assert.equal(limited.writes,2);
    if(quota){
      const small=JSON.parse(limited.value);assert(!small.ghost&&small.splits.length===10);
    }else assert.equal(limited.value,null);
    q.click('ghost-race');for(let i=0;i<121;i++)q.step();
    assert(q.ghost(),'session rematch works even with no persistent space');
  }
  const inFlight={value:null,writes:0};
  q=await page(inFlight,seed);q.click('race');inFlight.value=first;
  full(q);assert.equal(inFlight.value,first,'faster result saved by another tab wins');
  assert.equal(inFlight.writes,0);assert(!q.nodes['ghost-race'].hidden);
  q=await page({value:first,writes:0});q.click('ghost-race');keys(q,'Up');keys(q,'Right');
  for(let i=0;i<30;i++)q.step();
  assert(!q.ghost());assert.match(q.nodes['pace-note'].textContent,/steer to split/);
  const a=await page({value:first,writes:0}),b=await page({value:first,writes:0});
  a.click('replay');b.click('ghost-race');
  for(let i=0;i<900;i++){
    const ms=[16,10,31,100,2,50,73][i%7];
    if(i===41){keys(a,'Right');keys(b,'Right');}
    if(i===66){a.key('ArrowRight',false);b.key('ArrowRight',false);}
    a.step(ms);b.step(ms);
    assert.deepEqual(a.state(),b.state(),'the ghost has no effect on a frame of gameplay');
  }
  const multi={value:null,writes:0,multiplayer:true};
  q=await page(multi);q.click('multi');q.click('multi-bot-start');
  const dailySeed=q.layer().seed;
  assert.equal(multi.writes,0);q.click('pause');q.click('return-menu');
  q=await page(multi,dailySeed-1);q.click('race');keys(q,'Up');full(q);
  const solo=multi.value;assert.equal(JSON.parse(solo).seed,dailySeed);
  q.click('return-menu');q.click('multi');q.click('multi-bot-start');
  assert.equal(q.layer().seed,dailySeed);
  for(let i=0;i<150;i++){q.step();assert(!q.ghost());assert(q.nodes['ghost-mark'].hidden);}
  full(q);assert(q.nodes['ghost-race'].hidden&&q.nodes['split-review'].hidden);
  assert(multi.prefs.has('underbough.daily-bots.v1'));
  assert(!multi.prefs.get('underbough.daily-bots.v1').includes('ghost'));
  assert.equal(multi.value,solo,'a same-seed Multi finish cannot touch a solo record');
  q.click('return-menu');assert(!q.nodes['ghost-race'].hidden);
  console.log('Quota, stale tab, 900 identical physics frames, same-seed bot race and isolated daily results passed.');
  for(const edition of [1,2,3]){
    const ref={value:JSON.stringify({seed,edition,time:200}),writes:0};
    q=await page(ref);
    assert(!q.nodes.replay.hidden&&q.nodes['ghost-race'].hidden);
    q.click('replay');let down=null,fallen=false;
    for(let i=0;i<9000&&q.nodes.shell.dataset.view==='playing';i++){
      const lane=q.nodes['lane-guide'].style;
      let next=null;
      if(!q.nodes['trail-guide'].hidden){
        const dx=parseFloat(lane['--left'])+parseFloat(lane['--width'])/2-parseFloat(lane['--ball']);
        next=dx>2?'ArrowRight':dx< -2?'ArrowLeft':null;
      }
      if(next!==down){if(down)q.key(down,false);if(next)q.key(next,true);down=next;}
      if(q.layer().depth>0&&!fallen){fallen=true;keys(q,'Up');}
      q.step();
    }
    const made=JSON.parse(ref.value);assert(fallen);assert(made.ghost.layers.length>=2);
    q=await page(ref);assert(!q.nodes['ghost-race'].hidden);q.click('ghost-race');
    down=null;let inShaft=0,below=0;
    for(let i=0;i<9000&&q.nodes.shell.dataset.view==='playing';i++){
      const lane=q.nodes['lane-guide'].style;let next=null;
      if(!q.nodes['trail-guide'].hidden){
        const dx=parseFloat(lane['--left'])+parseFloat(lane['--width'])/2-parseFloat(lane['--ball']);
        next=dx>2?'ArrowRight':dx< -2?'ArrowLeft':null;
      }
      if(next!==down){if(down)q.key(down,false);if(next)q.key(next,true);down=next;}
      q.step();
      if(q.drop()){inShaft++;assert(!q.ghost());}
      else if(q.ghost()&&q.layer().depth){
        below++;
        assert.equal(q.layer().seed,made.ghost.layers[q.layer().depth][0]);
      }
    }
    assert(inShaft>20&&below>30);
    assert.equal(JSON.parse(ref.value).time,made.time);
    console.log('Edition '+edition+': '+inShaft+' in-shaft frames hidden; '+below+' matching lower-route ghost frames.');
  }
};
go().catch(e=>{console.error(e);process.exitCode=1;});
