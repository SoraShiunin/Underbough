// Offline renderer-only checks. No ride, browser, profile or network.
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const context=require('./blood-host.cjs').context({console,performance,AbortController});
for(const f of ['webgl','spatial-world-shaders','spatial-light','spatial-gpu','spatial-renderer']){
  let source=fs.readFileSync(path.resolve(__dirname,'../src',f+'.js'),'utf8');
  // Expose the private scale policy in this VM only.
  if(f==='spatial-gpu')source=source.replace('return RenderPass;','globalThis.SceneScale=SceneScale;return RenderPass;');
  vm.runInContext(source,context,{filename:f});
}
const {UBRenderPass,UMesh,UDevice}=context;
const runtime=vm.runInContext('UBlood',context);
const pass=Object.assign(Object.create(UBRenderPass.prototype),{
  serial:1,grouped:[],hidden:0,
  view:{eye:[0,0,0],f:[0,0,1],planes:[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1]],near:.05}
});
const d=Object.assign(Object.create(UDevice.prototype),{gl:{},renderPass:pass,handles:new Set(),stats:{}});
const mesh=new UMesh(),offset=[0,0,0];
for(let j=0;j<60;j++){
  const x=j%3===0?32:j%3===1?0:-32;
  for(let i=0;i<24;i++)mesh.tri([x,0,8],[x+1,0,8],[x,1,8],i===0?10:1);
}
const h=d.upload(mesh,true);
assert.equal(h.packetSize,72);
const source=h.index??Array.from({length:h.count},(_,i)=>i);
function fragments(from,count,eyeX){
  pass.serial++;pass.view.eye[0]=eyeX;pass.hidden=0;
  const t={stationary:true,from,count,offset,nearest:8};
  const seen=pass.clip([{h,t,z:8}],[]);
  const actual=seen.flatMap(e=>Array.from((e.geometry?.index??source).slice(e.t.from,e.t.from+e.t.count)));
  const expected=[];
  for(let i=from;i<from+count;i++){
    const x=[32,0,-32][Math.floor(i/72)%3];
    if(Math.abs(x-eyeX)<8)expected.push(source[i]);
  }
  assert.deepEqual(actual,expected);
  assert.equal(pass.hidden,count-expected.length);
  assert.equal(t.count,count);
}
for(const eye of [0,32,-32,0,97,0]){
  fragments(0,h.count,eye);
  fragments(81,2007,eye);
  fragments(1023,h.count-1023,eye);
}

// Contiguous prefix, middle and short-tail selections use the original
// buffers. A later split can retain a prefix changed only during direct draws.
for(const welded of [true,false]){
  const patch=new UMesh(),xs=[];
  for(let n=0;n<61;n++){
    const x=xs[n]=n<8?90:n<20?12:n<24?40:n<32?-4:n<36?20:n<40?-4:60;
    for(let i=0;i<(n===60?7:24);i++){
      const y=welded?0:(24*n+i)*.0001;
      patch.tri([x,y,8],[x+1,y,8],[x,y+1,8],1);
    }
  }
  const bank=d.upload(patch,true);
  assert.equal(!!bank.index,welded);
  const order=bank.index??Array.from({length:bank.count},(_,i)=>i);
  function check(eye,direct,from=0,count=bank.count-from){
    pass.serial++;pass.view.eye[0]=eye;pass.hidden=0;
    const t={stationary:true,from,count,offset,nearest:8};
    const [e]=pass.clip([{h:bank,t}],[]);
    const expected=[];
    for(let i=from;i<from+count;i++)if(Math.abs(xs[Math.floor(i/72)]-eye)<=8)expected.push(order[i]);
    assert.equal(pass.hidden,count-expected.length);
    if(!expected.length){assert(!e);return}
    assert.equal(e.geometry===bank.geometry,direct);
    const indices=e.geometry.index??order;
    assert.deepEqual(Array.from(indices.slice(e.t.from,e.t.from+e.t.count)),expected);
  }
  check(90,true);check(8,true,9*72+3,17*72);check(60,true,39*72);
  assert.equal(bank.geometry.children.size,0);
  check(0,false);check(8,true);check(8,true);check(150,false);check(16,false);
  assert.equal(bank.geometry.children.size,1);
  d.dispose(bank);pass.view.eye[0]=0;
}

// A pan swaps two adjacent packets, restoring the old prefix count for
// all later triangles. Observe actual WebGL offset units through bind().
const sent=[];
const gl={ELEMENT_ARRAY_BUFFER:1,ARRAY_BUFFER:2,bindVertexArray(){},bindBuffer(){},
  bufferSubData(target,byteOffset,src,first,len){sent.push([target,byteOffset,first,len])}};
{
  const patch=new UMesh();
  for(let n=0;n<60;n++){
    // Both culled positions clear the wind padding on the frustum planes.
    const x=n===20?-7:n===21?10:n<40?0:32;
    for(let i=0;i<24;i++)patch.tri([x,0,8],[x+1,0,8],[x,1,8],1);
  }
  const bank=d.upload(patch,true);
  const look=x=>{
    pass.serial++;pass.view.eye[0]=x;
    return pass.clip([{h:bank,t:{stationary:true,from:0,count:bank.count,offset,nearest:8}}],[])[0].geometry;
  };
  const page=look(0),saved=page.index.slice();
  page.vao={};page.dirty=0;
  assert.equal(look(4),page);page.bind(gl);
  assert.deepEqual(sent.splice(0),[[1,20*72*2,20*72,72]]);
  saved.set(bank.index.subarray(21*72,22*72),20*72);
  assert.deepEqual(page.index,saved);
  look(4).bind(gl);assert.equal(sent.length,0);
  page.vao=null;pass.view.eye[0]=0;d.dispose(bank);
}

// The compressed stream must round-trip on both context restore paths.
// Check every source vertex, including index seams and high emissive paint.
{
  const paint=new UMesh(),shade=[.337,1.31,2.857];
  for(let i=0;i<120;i++)paint.tri([1,0,0,.718,1.42,.357,-.728,.11],
    [1,2,3,.134,2],[0,2,3,.103,3],.371,shade);
  const src=new Float32Array(paint.vertices),r=d.upload(paint),idx=r.index;
  assert(idx&&r.shade.BYTES_PER_ELEMENT===2);
  const flags=({materials,leafCount,solidView,solidLight,scenery,timber,landCount,panCount})=>
    [materials,leafCount,solidView,solidLight,scenery,timber,landCount,panCount];
  const initial=flags(r);
  // Reusing the f64 builder or Wasm scratch must leave resident data intact.
  paint.vertices.fill(0);
  const other=d.upload(mesh,true);
  d.dispose(other);
  const shape=r.data,tones=r.shade;
  assert(shape.byteLength+tones.byteLength+idx.byteLength<src.byteLength);
  const old=Object.assign(Object.create(UDevice.prototype),{gl:{
    createBuffer(){return {}},bindBuffer(){},bufferData(){}
  }});
  r.geometry.dispose();
  old._send(r);
  assert(!r.shade&&r.index===idx);
  for(let i=0;i<r.count;i++)for(let j=0;j<12;j++){
    const v=r.data[idx[i]*12+j],orig=src[i*12+j];
    if(j>=3&&j<9)assert(Math.abs(orig-v)<=.5/(j<6?16384:4096));
    else assert(Object.is(v,orig));
  }
  r.buffer=r.indexBuffer=null;
  d._send(r);
  assert.deepEqual(r.data,shape);assert.deepEqual(r.shade,tones);assert.equal(r.index,idx);
  assert.deepEqual(flags(r),initial,'restore preserves material classification');
  d.dispose(r);assert(!r.data&&!r.shade&&!r.index);
  const bright=new UMesh().tri([1,0,0],[0,1,1],[0,2,1],7,[10.125,.34,.23]);
  const lamp=d.upload(bright);
  assert.equal(lamp.shade.BYTES_PER_ELEMENT,4);assert.equal(lamp.shade[3]/4096,10.125);
  d.dispose(lamp);
}

// Test a non-uniformly scaled, rotated model with several placements in
// the same frame and a light projection facing a different part of it.
{
  const g=d.upload(mesh,'instance');
  pass.serial++;pass.view.eye=[0,0,0];
  const turn=[0,2,0,-1,0,0,0,0,1];
  const place=y=>({h:g,t:{fixed:true,from:0,count:g.count,offset:[0,y,0],m:turn,nearest:8}});
  const commands=[place(-64),place(0),place(64),place(200)];
  const camera=pass.clip(commands,[]);
  assert.equal(camera.length,3);
  assert.equal(new Set(camera.map(e=>e.geometry)).size,3);
  const starts=e=>Array.from(e.geometry.index.slice(0,e.t.count)).map(i=>g.data[i*6]);
  for(let i=0;i<3;i++){
    assert.equal(camera[i].t.count,g.count/3);
    assert(starts(camera[i]).every(x=>Math.abs(x-(1-i)*32)<=1));
  }
  pass.params={lightCenter:{value:[0,64,8]},lightFrame:{value:[.02,0,0,0,.02,0,0,0,.006]}};
  const light=pass.clip([commands[1]],[],true);
  assert.equal(light.length,1);assert(starts(light[0]).every(x=>x>=32));
  assert(starts(camera[1]).every(x=>x<=1));
  assert.equal(pass.clip([{...commands[1],geometry:g.geometry}],[],true)[0].t.count,g.count);
  const old=g.geometry.userData.clusters[0].geometry;
  pass.serial++;assert.equal(pass.clip(commands,[])[0].geometry,old);
  const views=new Set([...camera,...light].map(entry=>entry.geometry));
  assert.equal(views.size,4);d.dispose(g);
  assert([...views].every(v=>v.disposed&&!v.shape));
}

const model=new UMesh();
for(const code of [1,3.35,7.92,10,27+32,29,6]){
  model.tri([0,0,0],[1,0,0],[0,1,0],code);
}
const m=d.upload(model);
function fixed(i){
  const matrix=[1+i,0,0,0,1,0,0,0,1];
  return {h:m,t:{fixed:true,coverage:1,mask:1,opacity:1,from:0,count:m.count,nearest:3,m:matrix,
    n:[1/(i+1),0,0,0,1,0,0,0,1],offset:[i,2,3],tint:[.1,.2,.3]}};
}
const full=Array.from({length:69},(_,i)=>fixed(i)),faded=fixed(70),partial=fixed(75);
faded.t.coverage=.51;partial.t.count-=3;
const commands=[...full,faded,partial],groups=pass.group(commands,false);
assert.equal(groups.length,8);
assert.equal(groups[0].geometry.instanceCount,64);
assert.equal(groups[0].geometry.shape,m.geometry.shape);
assert.equal(groups[0].geometry.instances[23*24+18],23);
assert.equal(groups[0].geometry.instances[23*24+9],Math.fround(1/24));
assert.equal(groups.at(-2),faded);assert.equal(groups.at(-1),partial);
assert.equal(commands.length,71);
const first=groups[0].geometry;
assert.notEqual(first,pass.group(commands,true)[0].geometry);
assert.equal(first,pass.group(commands,false)[0].geometry);
first.vao={};first.dirty=0;
commands[23]=fixed(99);pass.group(commands,false);first.bind(gl);
assert.deepEqual(sent.splice(0),[[2,23*24*4,23*24,24]]);
// Two changes before the next bind must both reach the GPU.
commands[9]=fixed(98);pass.group(commands,false);
commands[5]=fixed(97);pass.group(commands,false);first.bind(gl);
assert.deepEqual(sent.splice(0),[[2,5*24*4,5*24,5*24]]);
first.vao=null;
// A caster can sit outside the camera and still darken the trail. Keep
// anything whose shadow can cross the viewing volume, including low light.
const blocker={center:[18,0,7],box:[.2,.3,.2],radius:.5};
for(const sun of [[1,0,0],[.8,.6,0],[0,1,0],[-1,0,0]]){
  pass.view.sun=sun;
  assert.equal(pass.canShade(blocker),sun[0]>0);
}
pass.view.sun=[0,1,0];
assert.ok(pass.canShade({center:[0,26,8],radius:1}));
assert.equal(pass.canShade({center:[0,-26,8],radius:1}),false);
// Vary the sun and a known point in the frustum, then place an
// occluder between the two. Conservative rejection must never drop it.
for(let i=0;i<600;i++){
  const y=.04+.95*(i%101)/100,r=Math.sqrt(1-y*y),z=5+i%35;
  const sun=[r*Math.cos(i),y,r*Math.sin(i)],reach=i%120;
  const point=[z*.99*Math.sin(i*17),z*.99*Math.cos(i*13),z];
  pass.view.sun=sun;
  assert.ok(pass.canShade({center:point.map((x,j)=>x+reach*sun[j]),radius:.02}));
}

// The light sees a single round silhouette. Decorative paint must only
// appear in the visible pass, even when a spinning ball changes its skin.
{
  const lamp=Object.assign(Object.create(UBRenderPass.prototype),{
    commands:[],casters:[],translucent:[],center:[0,0,8],
    frame:[1/52,0,0,0,1/52,0,0,0,-1/176],view:{...pass.view,eye:[0,0,0],sun:[0,1,0]}
  });
  const spin={sphere:.66,alpha:1,center:[0,0,8],offset:[0,0,8],radius:.67,count:26274,from:0};
  lamp.submit(h,spin,8,true);
  assert.equal(lamp.commands.length,1);
  assert.equal(lamp.commands[0].t,spin);
  assert.equal(lamp.casters.length,1);
  const cast=lamp.casters.pop();
  assert.equal(cast.t.offset,spin.offset);
  assert.equal(cast.t.count,cast.geometry.index.length);
  assert.ok(cast.t.count<=3*1600);
  assert.equal(spin.count,26274);
  const p=cast.geometry.shape;
  for(let i=0;i<p.length;i+=6)assert.ok(Math.abs(Math.hypot(p[i],p[i+1],p[i+2])-.66)<1e-6);
  lamp.submit(h,{...spin,alpha:.6,transparent:true},8,true);
  assert.equal(lamp.casters.length,0,'transparent rivals and ghosts do not cast');
  lamp.submit(h,{...spin,count:24000},8,true);
  assert.equal(lamp.casters.pop().geometry,cast.geometry,'different finishes reuse one light mesh');
}

// A moving camera refreshes both tiles in one atlas before colour. A small
// device can fall back to one tile if the atlas cannot be allocated.
const shadow=Object.create(UBRenderPass.prototype),log=[],info={};
const crown=fixed(0),tree=fixed(1),wind=fixed(2);
crown.h={count:crown.t.count,leafCount:8000};
wind.t.coverage=.8;
Object.assign(shadow,{
  params:{projection:{value:[1,1,1,1]},lightCenter:{},lightFrame:{}},
  frame:[1],farFrame:[2],farCenter:[0,0,50],target:{},casters:[crown,tree,wind],farCasters:[tree,wind],
  ops:runtime.block(4),postU:{finishArt:{value:[0]},projection:{}},
  api:{targetPass(target,clear){if(clear===1){assert.equal(target,shadow.target);log.push('clear')}},
    shadowTile(x,size){log.push([x,size])},screen(){}},
  beauty:{resolve(){}},gleam:[{},{}],gleamU:{colorMap:{},spread:{},extractLight:{}},
  renderList(list,scene){
    const far=list===this.farCasters;
    assert.equal(this.params.lightFrame.value,far?this.farFrame:this.frame);
    assert.equal(this.params.lightCenter.value,far?this.farCenter:this.center);
    if(scene){log.push('eye');return 0}
    if(!far)assert.equal(list,this.casters);
    log.push(far?'far':'sun');return list.length;
  }
});
for(const post of [true,false]){
  shadow.small=!post;shadow.res=post?2048:1024;shadow.usePost=post;
  for(const z of [0,.45,.98,1.52,2.1,15.9,16.3,36.8]){
    shadow.farRes=z===0?0:shadow.res/2;
    shadow.params.lightCenter.value=shadow.center=[0,0,z];
    shadow.params.lightFrame.value=shadow.frame;log.length=0;
    shadow.renderFrame(info);
    assert.deepEqual(log,shadow.farRes?['clear',[0,shadow.res],'sun',[shadow.res,shadow.farRes],'far','eye']:['clear','sun','eye']);
    assert.equal(info.shadowReused,false);
    assert.equal(info.farShadowDraws,shadow.farRes?2:0);
    assert.equal(info.shadowDraws,shadow.farRes?5:3);
  }
}
shadow.ops.dispose();

// Packets from a distant caster must survive independent of the close tile.
// Keep big crowns while skipping the optional fine ground-cover suffix.
{
  const c=vm.runInContext('UBRender.camera(360,640,{eye:[0,0,0],target:[0,0,1],sun:[0,1,0],lead:1,ball:[0,0,4]},1024,512)',context);
  d.cam=c;pass.serial++;
  Object.assign(pass,{view:c,commands:[],casters:[],farCasters:[],translucent:[]});
  h.understory=h.count-72;
  d.draw(h,{offset:[0,0,104]});
  assert.equal(pass.casters.length,0);
  assert.equal(pass.farCasters.length,1);
  assert.equal(pass.farCasters[0].t.count,h.understory);
  assert.equal(pass.commands[0].t.count,h.count);
  assert.equal(pass.farCasters[0].t.farInside,true);
  d.draw(h,{offset:[0,0,104],from:h.understory,count:72});
  assert.equal(pass.farCasters.length,1);
  delete h.understory;
  const entry={h,t:{stationary:true,from:0,count:h.count,offset,nearest:8}};
  pass.params={lightCenter:{value:[0,0,8]},lightFrame:{value:[.02,0,0,0,.02,0,0,0,.006]}};
  // At noon the right bank cannot shade the narrow portrait view.
  pass.params.lightCenter.value=[32,0,8];
  assert.equal(pass.clip([entry],[],2).length,0);
  // A wide eye sees both banks. Their two light views must stay independent.
  pass.view=vm.runInContext('UBRender.camera(1920,360,{eye:[0,0,0],target:[0,0,1],sun:[0,1,0],fov:1.6},2048,1024)',context);
  pass.serial++;pass.params.lightCenter.value=[0,0,8];
  const close=pass.clip([entry],[],1)[0].geometry;
  pass.params.lightCenter.value=[32,0,8];
  const distant=pass.clip([entry],[],2)[0].geometry;
  assert.notEqual(close,distant);
  assert.notEqual(close.index[0],distant.index[0]);
}

// Retained geometry can straddle the camera after a bend. It belongs in
// the sun pass only, including during its final partial-coverage fade.
{
  d.cam=vm.runInContext('UBRender.camera(640,360,{eye:[0,0,0],target:[0,0,1],sun:[0,1,0]},2048)',context);
  Object.assign(pass,{view:d.cam,commands:[],casters:[],translucent:[]});
  d.draw(m,{offset:[0,0,7],coverage:.65,casterOnly:true,matched:true});
  assert.equal(pass.casters.length,1);assert.equal(pass.casters[0].t.coverage,.65);
  assert.equal(pass.commands.length+pass.translucent.length,0);
  d.draw(m,{offset:[0,0,7]});
  assert.equal(pass.commands.length+pass.translucent.length,1);
}

// A slow or disjoint GPU query must never block the render loop. Drive
// the same controller with a clocked fake query instead of a real context.
function scaleTest(){
  const ext={TIME_ELAPSED_EXT:30,GPU_DISJOINT_EXT:31};
  let active=null,issued=0,deleted=0,reading=0,disjoint=false;
  const g={
    QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,
    getExtension(name){assert.equal(name,'EXT_disjoint_timer_query_webgl2');return ext},
    createQuery(){issued++;return {ready:false}},
    beginQuery(type,q){assert.equal(type,30);assert.equal(active,null);active=q},
    endQuery(type){assert.equal(type,30);assert.ok(active);active=null},
    deleteQuery(q){assert.ok(!q.deleted);q.deleted=true;deleted++},
    getQueryParameter(q,k){
      if(k===1)return q.ready;
      assert.equal(k,2);assert.ok(q.ready&&!disjoint);reading++;return q.ns;
    },
    getParameter(k){assert.equal(k,31);return disjoint}
  };
  const scale=new context.SceneScale(g);
  function frame(height=720){
    scale.resize(1280,height,true);
    if(scale.begin())scale.end();
  }
  function finish(cost,cut=false,h=720){
    for(let i=0;!scale.pending&&i<50;i++)frame(h);
    assert.ok(scale.pending);
    Object.assign(scale.pending,{ready:true,ns:cost*1e6});
    disjoint=cut;frame(h);disjoint=false;
  }
  for(let i=0;i<60;i++)frame();
  assert.equal(issued,1);assert.equal(reading,0);assert.equal(scale.scale,1);
  finish(82,true);assert.equal(reading,0);
  // One long frame in an otherwise healthy sequence should be ignored.
  for(const ms of [74,15,14,15,12])finish(ms);
  assert.equal(scale.scale,1);
  for(const ms of [28,30,28,30,33])finish(ms);
  assert.equal(scale.scale,.75);
  for(let i=0;i<14;i++)finish(9);
  assert.equal(scale.scale,.75);
  finish(10);assert.equal(scale.scale,.8125);
  for(let i=0;i<50;i++)frame();
  assert.ok(scale.pending);
  assert.equal(scale.resize(1280,720,false),1);
  assert.equal(issued,deleted);
  for(let i=0;i<5;i++)finish(100,false,640);
  assert.equal(scale.scale,540/640);
  for(let i=0;i<100;i++)frame(590);
  assert.equal(scale.scale,1);
  assert.equal(scale.enabled,false);
  assert.equal(issued,deleted);
  const none=new context.SceneScale({getExtension:()=>null});
  assert.equal(none.resize(1920,1080,true),1);
  assert.equal(none.begin(),false);
}
scaleTest();
// The software renderer works in reciprocal depth. Check fully hidden
// fragments, ties, the far plane, clipped triangles and subpixel geometry.
const raster=Object.assign(Object.create(UDevice.prototype),{
  cam:{fx:1,fy:1,far:16,near:.125,weather:{ambient:[1,1,1],light:1,night:0},opening:1,rain:0,inside:0},
  cpuTex:[,,,,,[{data:new Uint8Array(4)}]],scanline:{},
  bufferWidth:8,bufferHeight:8,depth:new Float32Array(64),pixel:new Uint32Array(64)
});
function vertex(x,y,z){return [x*z,y*z,z,220,180,90,0,0,0,0,0,0,0,0,0]}
const points=z=>[vertex(-1,1,z),vertex(1,1,z),vertex(-1,-1,z)];
raster.depth.fill(.5);
assert.equal(raster._visibleSpan(...points(3)),false);
assert.equal(raster._visibleSpan(...points(2)),true);
raster.depth.fill(0);
assert.equal(raster._visibleSpan(...points(17)),false);
assert.equal(raster._visibleSpan(...points(3)),true);
assert.equal(raster._visibleSpan(vertex(.1,.1,2),vertex(.1,.102,2),vertex(.2,.1,2)),false);
raster.depth.fill(1);
raster.depth[41]=0;
assert.ok(raster._visibleSpan(...points(2)));
assert.equal(raster.scanline.top,5);
const state={opacity:1,mask:1};
raster._raster(...points(2),3,state,true);
assert.equal(raster.pixel[41],(0xff000000|(90<<16)|(180<<8)|220)>>>0);
assert.equal(raster.depth[41],.5);
assert.equal(raster.pixel.filter(v=>v!==0).length,1);
// A polygon created by near-plane clipping has no saved scanline.
raster.depth.fill(0);raster.pixel.fill(0);
raster._raster(...points(4),3,state);
assert.equal(raster.depth[0],.25);
assert.equal(raster.scanline.top,0);
const retired=[first,h.geometry.userData.packets.geometry];
d.dispose(h);d.dispose(m);
assert(retired.every(g=>g.disposed));assert.equal(d.handles.size,0);
console.log('Renderer ranges, packet culling, offscreen shadows, current-frame lighting, GPU timing, software depth, instance transforms, fade exclusions and buffer disposal passed.');
