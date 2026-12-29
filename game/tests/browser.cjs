// Optional offline checks. Run after build-multi.py. No account, external
// service, original browser profile, screenshots or gameplay saves are used.
'use strict';
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const {chromium}=require('playwright'),{pathToFileURL}=require('node:url');
const client=path.resolve(__dirname,'../dist/client'),file=path.join(client,'index.html');
const args=process.argv.slice(2),has=x=>args.includes(x);
const useGL=has('--gl'),mobile=has('--phone'),compare=has('--compare'),detailed=has('--full');
const sites=has('--sites')||!fs.existsSync(file);
const candidate=sites?path.join(client,'underbough.bin'):file;
const mediaPath=/^\/media\/([0-9a-f]{32}\.(mp3|webp|jpg))$/;
const mediaTypes={mp3:'audio/mpeg',webp:'image/webp',jpg:'image/jpeg'};
const baseline=compare?path.resolve(args[args.indexOf('--compare')+1]):null;
// --lighting advances the real ride clock in larger steps, then samples
// consecutive 60 Hz views at speed. Capture counters only, never screenshots.
const lighting=has('--lighting')&&useGL;
const seed=137,selected=+(process.env.TEST_REGION||0);
const samples=+(process.env.TEST_FRAMES||24);
const trim=(v,k=2)=>Number(v.toFixed(k));
const inspectPercentile=(v,f)=>v.slice().sort((x,y)=>x-y)[Math.max(0,Math.ceil(v.length*f)-1)];
function setup({seed,selected}){
  let random=seed;
  Math.random=()=>{random=(Math.imul(random,1664525)+1013904223)>>>0;return random/4294967296};
  crypto.getRandomValues=a=>{a.fill(seed);return a};
  localStorage.setItem('underbough.biomes.v3',JSON.stringify({count:17,auto:false,hold:selected}));
  const raf=window.requestAnimationFrame.bind(window),queue=[];
  const controlled=window.control={time:300,enabled:false,work:[],states:[],events:[],warnings:[]};
  window.requestAnimationFrame=fn=>{
    if(controlled.enabled&&fn.name==='frame'&&String(fn).includes('framePending')){
      queue.push(fn);
      return 100000+queue.length;
    }
    return raf(fn);
  };
  let lastEnd;
  controlled.step=ms=>{
    if(queue.length>1)throw Error('Multiple active game loops');
    const fn=queue.shift();
    if(!fn)return false;
    controlled.time+=ms;
    const t=performance.now();
    fn(controlled.time);
    const end=performance.now();
    // Keep browser/driver and Playwright delays outside the callback visible.
    if(controlled.gaps&&controlled.work.length)controlled.gaps.push(t-lastEnd);
    controlled.work.push(end-t);lastEnd=end;
    return true;
  };
  controlled.click=id=>document.getElementById(id).click();
  controlled.key=(code,on)=>window.dispatchEvent(new KeyboardEvent(on?'keydown':'keyup',{code,cancelable:true}));
  controlled.select=(id,n)=>{const x=document.getElementById(id);x.value=String(n);x.dispatchEvent(new Event('change'))};
}
function observe({lighting,mobile}){
  const c=window.control,world=document.getElementById('world');
  c.enabled=true;
  if(lighting){
    const submit=UBRenderPass.prototype.renderList;
    c.sun={frames:0,depth:0,farDepth:0,maxFarOnlyM:0,travel:0,maxSpeed:0,retained:0,minLead:1,maxLead:0,
      canvasWrites:0,framebufferChecks:0,sceneSizes:[]};
    // Canvas width/height reflect to attributes even on same-value writes.
    // Count those too without intercepting the native canvas setters.
    const shell=document.getElementById('shell');
    const watch=new MutationObserver(records=>{
      if(shell.dataset.view==='playing')c.sun.canvasWrites+=records.length;
    });
    watch.observe(world,{attributes:true,attributeFilter:['width','height']});
    c.stopWatch=()=>{watch.disconnect();delete c.stopWatch};
    // Track the viewport without forcing a synchronous GL state query.
    const check=WebGL2RenderingContext.prototype.checkFramebufferStatus;
    WebGL2RenderingContext.prototype.checkFramebufferStatus=function(target){
      if(this.canvas===world&&c.stopWatch&&shell.dataset.view==='playing')c.sun.framebufferChecks++;
      return check.call(this,target);
    };
    const vp=WebGL2RenderingContext.prototype.viewport;
    WebGL2RenderingContext.prototype.viewport=function(x,y,w,h){
      if(this.canvas===world)c.sun.viewport=[w,h];
      return vp.call(this,x,y,w,h);
    };
    UBRenderPass.prototype.renderList=function(list,scene){
      const p=this.params,data=this.view.gpuView,far=!scene&&list===this.farCasters;
      const matches=(u,k)=>u.value.every((v,i)=>Math.fround(v)===Math.fround(data[k+i]));
      if(!matches(p.lightCenter,far?54:33)||!matches(p.lightFrame,far?57:36))
        throw Error('Sun pass used stale or partial frame data');
      if(scene){
        c.sun.sceneViewport=c.sun.viewport;
        if(!matches(p.farLightCenter,54)||!matches(p.farLightFrame,57)||!matches(p.farLightSnap,66)||
           data[68]!== (this.small?512:1024))throw Error('Incorrect far shadow uniforms');
        return submit.call(this,list,scene);
      }
      if(!far){
        if(list!==this.casters||c.sun.depth!==c.sun.farDepth)throw Error('Unexpected near shadow pass');
        c.sun.depth++;
        this.nearSerial=this.api.serial;
        return this.nearCount=submit.call(this,list,scene);
      }
      if(++c.sun.farDepth!==c.sun.depth||this.nearSerial===this.api.serial)throw Error('Far shadow pass was not refreshed');
      // Sample actual opaque draws after packet culling, excluding shared casters.
      const shared=new Set(this.casters.map(e=>e.t.center)),centers=this.farOnly=[],issue=this.api.issue;
      this.api.issue=function(...args){
        const t=args[4];
        if(args[6]>0&&!t.transparent&&!t.sphere&&!shared.has(t.center))centers.push(t.center);
        return issue.apply(this,args);
      };
      try{return this.farCount=submit.call(this,list,scene)}
      finally{this.api.issue=issue}
    };
  }
  const draw=SpatialCourse.prototype.draw,cue=ForestSound.prototype.hit,flight=UFreecam.prototype.draw;
  SpatialCourse.prototype.draw=function(...a){
    const ret=draw.apply(this,a);
    const s=a[3];
    if(lighting){
      window.shadowCourse=this;
      const sun=c.sun;
      sun.frames++;sun.travel=Math.max(sun.travel,s.z);sun.maxSpeed=Math.max(sun.maxSpeed,s.speed);
      sun.retained=Math.max(sun.retained,this.layer.rearCasters.size);
      const pass=this.device.renderPass,stats=this.device.stats;
      if(sun.frames!==sun.depth||sun.frames!==sun.farDepth||stats.shadowReused||
         stats.farShadowDraws!==pass.farCount||stats.shadowDraws!==pass.nearCount+pass.farCount)
        throw Error('Expected both current shadow passes per rendered view');
      if(c.stopWatch&&!this.flight&&!a[5]&&a[4]>0){
        sun.canvas??=[world.width,world.height];
        if(world.width!==sun.canvas[0]||world.height!==sun.canvas[1])
          throw Error('Adaptive scaling resized the display canvas');
        const w=stats.sceneWidth,h=stats.sceneHeight;
        if(w!==sun.sceneViewport[0]||h!==sun.sceneViewport[1]||!(w>0&&h>0&&w<=world.width&&h<=world.height)||
           sun.viewport[0]!==world.width||sun.viewport[1]!==world.height)
          throw Error('Scene dimensions do not match the actual viewport');
        const previous=sun.sceneSizes.at(-1);
        if(!previous||previous[0]!==w||previous[1]!==h)sun.sceneSizes.push([w,h]);
        if(mobile&&(stats.shadowSize!==1024||stats.farShadowSize!==512||
           pass.target.width!==1536||pass.target.height!==1024))
          throw Error('Phone shadow tiles changed with scene resolution');
      }
      if(!this.flight&&!a[5]&&!a[6]&&a[4]>0){
        const {view:v,params:p}=pass,lead=this.layer.view.lead,ball=this.lastCamera.ball;
        if(!pass.nearCount)throw Error('Missing near ride shadows');
        for(const center of pass.farOnly)
          sun.maxFarOnlyM=Math.max(sun.maxFarOnlyM,center.reduce((d,x,i)=>d+(x-ball[i])*v.f[i],0));
        if(!(lead>=0&&lead<=1&&v.lead===lead))throw Error('Ride and sun lead diverged');
        sun.minLead=Math.min(sun.minLead,lead);sun.maxLead=Math.max(sun.maxLead,lead);
        const near=(x,y)=>Math.abs(x-y)<1e-5;
        for(const [span,depth,ahead,center,axes,offset] of [
          [64,176,11.5+6*lead,p.lightCenter,p.lightFrame,p.lightSnap],
          [192,384,54+12*lead,p.farLightCenter,p.farLightFrame,p.farLightSnap]]){
          const frame=axes.value,snap=offset.value;
          for(let j=0;j<3;j++)if(!near((j===2?depth:span)*Math.hypot(frame[j],frame[j+3],frame[j+6]),1))
            throw Error('Shadow span or depth changed at speed');
          for(let i=0;i<3;i++){
            const shift=span*span*(frame[3*i]*snap[0]+frame[3*i+1]*snap[1]);
            if(!near(center.value[i]-shift,ball[i]+v.f[i]*ahead))throw Error('Sun focus left its ball-relative anchor');
          }
        }
        if(this.device.grove){
          const focus=p.shadeFocus.value,at=(i,d=22+6*lead)=>v.eye[i]+v.f[i]*d;
          for(const [j,i] of [[0,0],[1,2]])
            if(!near(focus[j]+p.groveTile.value[j],at(i)-v.sun[i]/v.sun[1]*at(1))||
               !near(focus[j+2]+p.floodTile.value[j],at(i,12)))
              throw Error('Canopy or wetland focus drifted');
        }
      }
    }
    if(c.sample&&!c.pixels){
      const g=world.getContext('webgl2'),w=g.drawingBufferWidth,h=g.drawingBufferHeight;
      const rgba=new Uint8Array(w*h*4);
      g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,rgba);
      if(g.getError()!==g.NO_ERROR)throw Error('WebGL rejected the frame');
      const samples=[];
      for(let y=4;y<h;y+=8)for(let x=4;x<w;x+=8){
        const i=(x+y*w)*4;samples.push(rgba[i],rgba[i+1],rgba[i+2]);
      }
      c.pixels=samples;
    }
    if(!this.flight&&!a[5]){
      c.states.push([s.z,s.x,s.vx,s.speed,s.hop,s.time,s.rot]);
      c.camera=[...this.lastCamera.eye,...this.lastCamera.target,this.lastCamera.fov];
      if(c.camera.some(x=>!Number.isFinite(x)))throw Error('Nonfinite ride camera');
    }
    return ret;
  };
  ForestSound.prototype.hit=function(...a){c.events.push(a[0]);return cue.apply(this,a)};
  UFreecam.prototype.draw=function(...a){
    const result=flight.apply(this,a);
    if(this.ready){
      c.flight={radius:this.radius,eye:[...this.eye],frozen:this.frozen,sun:this.sun,time:this.time,
        replay:!!this.replay,speed:this.speed,biome:this.id,hidden:!this.showBall};
      if(this.eye.some(x=>!Number.isFinite(x)))throw Error('Nonfinite flight eye');
    }
    return result;
  };
  return {renderer:world.dataset.renderer,pipeline:world.dataset.pipeline,active:typeof UBlood==='object',
    wasm:atob(UNDERBOUGH_WASM).length,boot:performance.now(),save:localStorage.getItem('underbough.biomes.v3')};
}
// One diagnostic draw after timing. Sample the live atlas on the actual
// ground triangles in a strip ahead of the ball, independent of fog and
// surface paint. Count only receivers with zero close-tile contribution.
function shadowReceivers(){
  const course=window.shadowCourse,pass=course.device.renderPass,r=pass.api,g=r.gl;
  const w=160,h=320,texels=new Uint8Array(w*h*4),target=r.target('probe');
  const source=globalThis.ubLightQuality;
  const shader=r.compile('shadow receivers',`
    precision highp float;
    in vec3 pos;
    uniform vec3 offset,probeBall,eye,forward;
    out vec3 wp; out float depth;
    void main(){
      wp=pos+offset;
      vec3 delta=wp-probeBall;
      depth=dot(wp-eye,forward);
      gl_Position=vec4(delta.x/32.,delta.z/80.-1.,0.,1.);
    }`,`
    precision highp float;
    in vec3 wp; in float depth; uniform vec3 sun;
    out vec4 pixel;
    ${source.slice(0,source.indexOf('float regionWeight'))}
    ${source.slice(source.indexOf('float sunWeight'),source.indexOf('vec3 scannedNormal'))}
    void main(){
      float weight=sunWeight(lightFrame*(wp-lightCenter),lightSnap);
      pixel=vec4(1.-sunVisibility(),weight,1.,1.);
    }`);
  try{
    const u={...pass.params,probeBall:{value:course.lastCamera.ball}};
    target.size(w,h);r.targetPass(target,2);
    for(const mesh of course.layer.cells.values()){
      if(mesh.floorCount)r.issue(shader,u,4,mesh.geometry,{offset:course.layer.offset},0,mesh.floorCount);
    }
    g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,texels);
    if(g.getError()!==g.NO_ERROR)throw Error('Shadow receiver readback failed');
    let remote=0,shaded=0,maxZ=0;
    for(let i=0;i<w*h;i++){
      const z=(Math.floor(i/w)+.5)*160/h;
      if(z<=80||texels[i*4+2]<250||texels[i*4+1]>0)continue;
      remote++;
      if(texels[i*4]>=26){shaded++;maxZ=Math.max(maxZ,z)}
    }
    return {remote,shaded,maxZ};
  }finally{r.targetPass(null);target.dispose();shader.dispose()}
}
async function inspect(browser,url,label){
  const viewport=mobile?{width:390,height:740}:{width:640,height:360};
  const context=await browser.newContext({hasTouch:mobile,isMobile:mobile,serviceWorkers:'block',viewport,deviceScaleFactor:1});
  const errors=[],external=[],origin=new URL(url).origin,hosted=sites&&label!=='reference';
  const media=new Set();
  try{
    await context.route('**/*',r=>{
      const u=new URL(r.request().url());
      if(u.href===url||['blob:','data:'].includes(u.protocol))return r.continue();
      if(hosted&&u.origin===origin&&mediaPath.test(u.pathname+u.search))return r.continue();
      external.push(u.href);return r.abort();
    });
    const page=await context.newPage();page.setDefaultTimeout(120000);
    if(hosted)page.on('response',response=>{
      const m=mediaPath.exec(new URL(response.url()).pathname);
      if(!m)return;
      if(!response.ok()||response.headers()['content-type']!==mediaTypes[m[2]])errors.push('Invalid local media: '+m[1]);
      else media.add(m[1]);
    });
    page.on('pageerror',e=>{errors.push(e.message);console.error(label,'error',e.stack?.slice(0,420))});
    page.on('console',e=>{if(e.type()==='error')errors.push(e.text().slice(0,240));if(e.type()==='warning'&&/Underbough|INVALID_|GL_INVALID/.test(e.text())){console.warn(e.text().slice(0,900));errors.push(e.text().slice(0,180))}});
    await page.addInitScript(setup,{seed,selected});
    const clock=Date.now();
    await page.goto(url,{waitUntil:'domcontentloaded'});
    await page.waitForFunction(()=>document.querySelector('#world').dataset.painted==='true'&&!document.querySelector('#primary').disabled,null,{polling:100});
    const ready=await page.evaluate(observe,{lighting:lighting&&label!=='reference',mobile});
    console.log(label,'ready',JSON.stringify({...ready,wall:Date.now()-clock}));
    assert.equal(ready.active,label!=='reference');
    assert.equal(ready.renderer,useGL?'webgl2':'software');
    if(useGL&&label!=='reference')assert.equal(ready.pipeline,'blood-webgl2','the high quality Blood renderer must stay active');
    const click=async id=>page.evaluate(id=>control.click(id),id);
    const tick=async(ms=1000/60)=>page.evaluate(ms=>control.step(ms),ms);
    const key=(name,down)=>page.evaluate(([code,on])=>control.key(code,on),[name,down]);
    async function until(selector,condition){
      const start=Date.now();
      while(Date.now()-start<180000){
        const done=await page.evaluate(([selector,condition])=>{
          const el=document.querySelector(selector);
          if(el.dataset[condition[0]]===condition[1])return true;
          control.step(1000/60);return false;
        },[selector,condition]);
        if(done)return;
        if(errors.length)throw Error(errors.join(' / '));
        await page.waitForTimeout(8);
      }
      throw Error('Game did not reach '+condition.join(' '));
    }
    const play=async id=>{await click(id);await until('#shell',['view','playing']);await tick()};
    await play('primary');
    await key('ArrowUp',true);await key('ArrowLeft',true);
    if(mobile){
      await key('ArrowUp',false);await key('ArrowLeft',false);
      const touch=await page.context().newCDPSession(page);
      for(const [type,points] of [['touchStart',[{x:185,y:430}]],['touchMove',[{x:138,y:340}]]])
        await touch.send('Input.dispatchTouchEvent',{type,touchPoints:points});
    }
    await page.evaluate(lighting=>{control.work.length=0;if(lighting)control.gaps=[]},lighting);
    for(let i=0;i<samples;i++){
      if(i===(lighting?1:Math.floor(samples/2)))await key('ArrowLeft',false);
      if(useGL&&has('--pixels')&&i===samples-1)await page.evaluate(()=>control.sample=true);
      assert(await tick(lighting&&i<16?200:1000/60),'Gameplay scheduler slept');
    }
    const run=await page.evaluate(()=>{
      control.stopWatch?.();
      return {...control,stats:{...document.querySelector('#world').dataset},bytes:typeof UBlood==='object'?UBlood.e.memory.buffer.byteLength:0};
    });
    assert(run.states.at(-1)[0]>0&&run.states.at(-1)[3]>8&&run.states.at(-1)[1]<0,'no analog response');
    assert.equal(+run.stats.biomeId,selected);
    if(useGL&&label!=='reference')assert.equal(run.stats.pipeline,'blood-webgl2');
    if(useGL&&has('--pixels'))assert(new Set(run.pixels).size>40,'empty frame');
    if(lighting&&label!=='reference'){
      console.log('Lighting',JSON.stringify(run.sun));
      assert.equal(run.sun.canvasWrites,0,'Unexpected canvas dimension writes while riding');
      assert.equal(run.sun.framebufferChecks,0,'Unexpected framebuffer validation while riding');
      if(mobile&&selected===0&&samples>=20)
        assert(run.sun.sceneSizes.length>1,'Accelerated phone ride never changed scene resolution');
      assert(run.sun.frames>=samples&&run.sun.maxSpeed>24&&run.sun.retained>0&&run.sun.retained<=4,
        'Use at least 16 frames to cross a streaming boundary at speed');
      assert(run.sun.maxLead>run.sun.minLead,'Shadow lead did not respond to acceleration');
      if(selected===0&&samples>=20)assert(run.sun.maxFarOnlyM>80,'No far-only opaque shadow draw beyond 80 m');
      if(has('--receivers')){
        const probe=await page.evaluate(shadowReceivers);
        console.log('Far ground',JSON.stringify(probe));
        if(selected===0&&samples>=20)assert(probe.shaded>0,'Missing distant shadows on the ground');
      }
    }
    const pause=async()=>{await key('Escape',true);await key('Escape',false);await tick();assert.equal(await page.locator('#shell').getAttribute('data-view'),'paused')};
    await pause();
    const before=await page.evaluate(()=>control.states.at(-1));
    await tick(800);
    assert.deepEqual(await page.evaluate(()=>control.states.at(-1)),before);
    await key('ArrowUp',false);
    if(detailed&&label!=='reference'){
      await click('open-freecam');await until('#freecam',['ready','true']);
      await key('KeyW',true);await tick(60);await tick(60);await key('KeyW',false);
      await click('fc-pause');await tick(60);
      const first=await page.evaluate(()=>control.flight);
      assert(first.frozen&&first.radius<=40.00001);
      await page.evaluate(()=>{const n=document.getElementById('fc-clock');n.value='199';n.dispatchEvent(new Event('input'))});
      await tick(60);
      const later=await page.evaluate(()=>control.flight);
      assert.equal(first.time,later.time);assert.notEqual(first.sun,later.sun);
      await click('fc-exit');await tick(30);
      assert.equal(await page.locator('#shell').getAttribute('data-view'),'paused');
      assert.deepEqual(await page.evaluate(()=>control.states.at(-1)),before);
      await click('ride-reel');await until('#freecam',['ready','true']);await tick(35);
      assert(await page.evaluate(()=>control.flight.replay));
      await click('fc-exit');await tick();
      await page.setViewportSize({width:viewport.width+8,height:viewport.height+6});await tick();
    }
    await click('primary');await tick();
    assert.equal(await page.locator('#shell').getAttribute('data-view'),'playing');
    await page.evaluate(()=>window.dispatchEvent(new Event('blur')));await tick();
    assert.equal(await page.locator('#shell').getAttribute('data-view'),'paused');
    if(detailed&&label!=='reference'){
      await click('return-menu');await until('#shell',['view','title']);await tick();
      await page.waitForFunction(()=>{if(!document.getElementById('primary').disabled)return true;control.step(16);return false},null,{polling:25});
      await click('open-freecam');await until('#freecam',['ready','true']);
      assert.equal(await page.locator('#fc-biome option').count(),17);
      await page.evaluate(()=>control.select('fc-biome',13));await until('#freecam',['ready','true']);
      assert.equal(await page.evaluate(()=>control.flight.biome),13);
      await click('fc-exit');await tick();
      assert.equal(JSON.parse(await page.evaluate(()=>localStorage.getItem('underbough.biomes.v3'))).hold,selected);
      await play('race');await key('ArrowUp',true);await tick(120);await tick(120);
      assert(await page.evaluate(()=>control.states.at(-1)[3]>8));
      await pause();await click('secondary');await until('#shell',['view','playing']);await tick();
      assert(await page.evaluate(()=>control.states.at(-1)[0]<1));
    }
    assert.deepEqual(external,[]);assert.deepEqual(errors,[]);
    if(hosted)assert(media.size>0,'Sites did not request local media');
    const stats={frames:samples,work_p50:trim(inspectPercentile(run.work,.5)),work_p95:trim(inspectPercentile(run.work,.95)),
      ...(hosted?{mediaFiles:media.size}:{}),
      work_max:trim(inspectPercentile(run.work,1)),
      ...(run.gaps?.length?{between_ticks_p95:trim(inspectPercentile(run.gaps,.95)),between_ticks_max:trim(inspectPercentile(run.gaps,1))}:{}),
      state:run.states.at(-1),audio:run.events,wasmMemory:run.bytes};
    console.log(label,'ok',JSON.stringify(stats));
    return run;
  }finally{await context.close()}
}
(async()=>{
  const flags=['--disable-component-update','--no-default-browser-check','--no-first-run','--disable-sync','--disable-background-networking','--mute-audio'];
  if(useGL)flags.push('--use-angle=swiftshader','--enable-unsafe-swiftshader');
  else flags.push('--disable-webgl');
  const browser=await chromium.launch({executablePath:process.env.CHROME||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:flags});
  let server;
  try{
    console.log('Chrome',await browser.version(),mobile?'phone':'desktop');
    if(sites||compare||has('--http')){
      server=http.createServer((request,response)=>{
        const m=sites&&mediaPath.exec(request.url);
        const source=m?path.join(client,'media',m[1]):request.url==='/reference/'&&baseline?baseline:request.url==='/underbough/'?candidate:null;
        const stat=source&&fs.statSync(source,{throwIfNoEntry:false});
        if(!stat?.isFile()){response.writeHead(request.url==='/favicon.ico'?204:404);response.end();return}
        response.writeHead(200,{'Content-Type':m?mediaTypes[m[2]]:'text/html; charset=utf-8','Content-Length':stat.size,'Cache-Control':'no-cache'});
        fs.createReadStream(source).on('error',()=>response.destroy()).pipe(response);
      });
      await new Promise((ok,fail)=>server.once('error',fail).listen(0,'127.0.0.1',ok));
      const origin='http://127.0.0.1:'+server.address().port;
      const a=compare?await inspect(browser,origin+'/reference/','reference'):null;
      const b=await inspect(browser,origin+'/underbough/','Blood');
      if(a){
        assert.equal(a.states.length,b.states.length);
        for(let i=0;i<a.states.length;i++)for(let j=0;j<a.states[i].length;j++)
          assert(Math.abs(a.states[i][j]-b.states[i][j])<1e-8,'Browser divergence at '+[i,j]);
        assert.equal(a.camera.length,b.camera.length);
        assert(a.camera.every((x,i)=>Math.abs(x-b.camera[i])<1e-7),'camera mismatch');
        assert.deepEqual(a.events,b.events);
        if(a.pixels){
          assert.equal(a.pixels.length,b.pixels.length);
          const dif=a.pixels.map((v,i)=>Math.abs(v-b.pixels[i]));
          const mean=dif.reduce((a,b)=>a+b,0)/dif.length;
          console.log('Sampled RGB',dif.length/3,'mean absolute channel difference',trim(mean,4),'p95',inspectPercentile(dif,.95));
          assert(mean<8,'Unexpected difference in scene colour');
        }
        console.log('Matched input, ride, final lens and audio cue sequence');
      }
    }else await inspect(browser,pathToFileURL(candidate).href,'standalone');
  }finally{server?.close();await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
