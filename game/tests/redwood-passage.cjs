// Exercise the live model recipes with no mesh files or injected geometry.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=name=>fs.readFileSync(path.join(__dirname,'..','src',name),'utf-8');
const ctx=require('./blood-host.cjs').context({check:assert,console,
  UNDERBOUGH_ASSETS:{'redwood-passage-bark.webp':'data:fixture'},
  UNDERBOUGH_SOUND:{'redwood-passage-creak':'fixture'}});
if(vm.runInContext('!!UBlood.e.ub_sculpt_normals',ctx))vm.runInContext(source('sculpt.js'),ctx,{filename:'sculpt.js'});
for(const name of ['route.js','biomes.js','spatial-renderer.js','spatial-surface.js','spatial-trail.js','spatial-hollow-passage.js'])
  vm.runInContext(source(name),ctx,{filename:name});
vm.runInContext(`
check.equal(uPassageModels.length,0);
for(const [key,form] of [['root',0],['flowerA',0],['flowerA',1],['flowerA',2]]){
  const model=uPassageModel(key,form),{points,colors,indices,normals}=model;
  check.equal(model,uPassageModel(key,form),'reuse generated topology');
  check.equal(colors.length,points.length);
  check.equal(indices.length%3,0);
  check(indices.length>0&&indices.length/3<=(key==='root'?360:112));
  check(points.every(([x,y,z])=>Math.abs(x)<=.5&&Math.abs(z)<=.5&&y>=0&&y<=1));
  check(points.some(p=>p[1]===0)&&points.some(p=>p[1]>.9));
  if(UBlood.e.ub_sculpt_normals)check(normals.every(n=>Math.abs(Math.hypot(...n)-1)<1e-5));
  for(let i=0;i<indices.length;i+=3){
    const a=points[indices[i]],b=points[indices[i+1]],c=points[indices[i+2]];
    const [u,v,w]=b.map((x,j)=>x-a[j]),[x,y,z]=c.map((x,j)=>x-a[j]);
    check(Math.hypot(v*z-w*y,w*x-u*z,u*y-v*x)>1e-8,'nondegenerate surface');
  }
}
const all=[];
for(let n=1;n<=72;n++){
  const route=makeRoute(Math.imul(n,0x71a810db)>>>0);
  route.passageArt=true;setRoute(route);
  const old=route.contacts,window=route.window;
  const hole=sectionContacts(route,1).find(o=>o.kind==='hole');
  const i=Math.floor(hole.z/SCENE_CHUNK);
  const root=uPassagePlan(route,i).find(x=>x.key==='root');
  check(root);
  check.equal(Math.sign(root.x),-Math.sign(hole.x));
  check(Math.abs(root.x)-root.w*.5-root.l*.5*Math.abs(Math.sin(root.yaw))>TRACK_HALF);
  check(uPassagePlan(route,i-1).every(p=>p.key!=='root')&&uPassagePlan(route,i+1).every(p=>p.key!=='root'));
  check.equal(route.contacts,old);check.equal(route.window,window);
  const no=new UMesh(),yes=new UMesh(),again=new UMesh();
  check.equal(uPassageDecor(no,i,route,null),0);
  const added=uPassageDecor(yes,i,route),repeated=uPassageDecor(again,i,route);
  check(added>0&&added<=U_PASSAGE_ROOT_LIMIT+U_PASSAGE_FLOWER_LIMIT);
  check.equal(added,repeated);check.deepEqual(yes.vertices,again.vertices);
  check(yes.vertices.every(Number.isFinite));
  check(yes.vertices.filter((v,j)=>j%12===11).some(x=>Math.floor(x)%32===25));
  if(n===1){
    const bare=new UMesh();
    check.equal(uPassageDecor(bare,i,route,uPassageParts,false),added);
    check.equal(Math.floor(bare.vertices[11])%32,1,'ordinary wood if the bark image fails');
    check.deepEqual(bare.vertices.filter((_,k)=>k%12<6),yes.vertices.filter((_,k)=>k%12<6));
  }
  const color=[.5,.4,.3],side=Math.sign(hole.x);
  const safe=uPassageBypassTint(route,hole,hole.z,-side*1.9,color);
  check(safe[0]>color[0]&&safe[2]>color[2]);
  check.equal(uPassageBypassTint(route,hole,hole.z,side*1.9,color),color);
  // Color + material can change, but spatial/distance geometry is byte-for-byte identical.
  const a=new UMesh(),b=new UMesh();
  route.passageArt=false;uTrailChunk(a,i);
  route.passageArt=true;uTrailChunk(b,i);
  check.equal(a.triangles,b.triangles);
  check.deepEqual(a.vertices.filter((_,i)=>i%12<6),b.vertices.filter((_,i)=>i%12<6));
  check(b.vertices.some((v,i)=>i%12===11&&Math.floor(v)%32===25));
  const cue=new RedwoodPassageCue(true),z=hole.z-(hole.length??2.9);
  check.equal(cue.sample(route,route.contacts,{x:0,z:z-32,speed:37,hop:0}),null);
  check.equal(cue.sample(route,route.contacts,{x:0,z:z-19,speed:37,hop:.4}),null);
  const heard=cue.sample(route,route.contacts,{x:0,z:z-18,speed:31,hop:0});
  check(heard&&heard.id===hole.i&&Math.sign(heard.pan)===side&&Math.abs(heard.pan)<.71);
  for(let k=17;k>=1;k--)check.equal(cue.sample(route,route.contacts,{x:2,z:z-k,speed:37,hop:0}),null);
  const future=sectionContacts(route,5).find(o=>o.kind==='hole');
  if(future){
    refreshContacts(route,future.z);
    const second=cue.sample(route,route.contacts,{x:0,z:future.z-19,speed:30,hop:0});
    check.equal(second?.id,future.i);
  }
  cue.reset();refreshContacts(route,hole.z);
  check(cue.sample(route,route.contacts,{x:0,z:z-18,speed:31}));
  route.passageArt=false;
  check.equal(new RedwoodPassageCue(true).sample(route,route.contacts,{x:0,z:z-18,speed:31}),null);
  route.passageArt=true;
  const routePlants=Array.from({length:48},(_,k)=>uPassagePlan(route,k)).flat().filter(p=>p.key!=='root');
  check(routePlants.length>=12&&routePlants.length<45);
  check(routePlants.every(p=>p.key==='flowerA'),'one trillium species on the same banks');
  check(routePlants.every(p=>Math.abs(p.x)-p.w*.5-p.l*.5>TRACK_HALF));
  all.push(routePlants[0].x+':'+routePlants[0].z);
}
check(new Set(all).size>69);
for(const [depth,edition,art,biomes] of [[1,3,true,false],[0,2,true,false],[0,3,false,false],[0,3,true,true]]){
  const r=makeRoute(2,depth,Infinity,edition);r.passageArt=art;
  if(biomes){
    r.biome=new BiomePlan(new BiomeBook({getItem:()=>JSON.stringify({count:11,auto:false,hold:3}),setItem(){}}),r.seed);
    r.biomeOffset=0;
  }
  setRoute(r);
  for(let i=0;i<60;i++)check.equal(uPassageDecor(new UMesh(),i,r),0);
}
`,ctx);

const no=require('./blood-host.cjs').context({check:assert});
for(const name of ['route.js','spatial-hollow-passage.js'])vm.runInContext(source(name),no,{filename:name});
vm.runInContext('check(uPassageEnabled());check.equal(uPassageBark,false);check.equal(new RedwoodPassageCue().enabled,false);',no);

const a=require('./blood-host.cjs').context({});
vm.runInContext(source('sound.js'),a);
const Audio=a.ForestSound,s=new Audio(),calls=[];
s.ctx={state:'running'};s.play=(...args)=>{calls.push(args)};
s.passageApproach(-.56,36);
assert.equal(calls.length,0,'no forged or synthesized sponsor clip');
s.clips.set('redwood-passage-creak',{key:'unit sample'});
s.muted=true;s.passageApproach(-.56,36);
s.muted=false;s.paused=true;s.passageApproach(-.56,36);
assert.equal(calls.length,0,'respect master mute and pause');
s.paused=false;s.passageApproach(-.56,36);
assert.equal(calls.length,1);
assert.deepEqual(calls[0],['redwood-passage-creak',.125+.055*(36/37),-.56,{key:'unit sample'}]);
console.log('72 Redwood seeds: one visible outer-root per mouth, safe procedural flowers, unchanged playable geometry, contrasting bypass, and no cue repeats or errors.');
