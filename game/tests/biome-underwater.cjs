const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..'),build=fs.readFileSync(path.join(root,'build.py'),'utf8');
const modules=[...build.match(/MODULES = \(([\s\S]*?)\)/)[1].matchAll(/"([^"]+\.js)"/g)].map(m=>m[1]);
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of modules.filter(x=>!['main.js','images.js','sound.js'].includes(x)))
 vm.runInContext(fs.readFileSync(path.join(root,'src',f),'utf8'),ctx,{filename:f});
const data=vm.runInContext(`
const memory=v=>({values:new Map(v),getItem(k){return this.values.get(k)??null;},setItem(k,v){this.values.set(k,v);}});
const old={count:13,meter:Array(12).fill(1000).concat(999),enabled:Array(13).fill(true),auto:true,hold:11};
const storage=memory([[BIOME_EXPANSION_KEY,JSON.stringify(old)]]);
const current=new BiomeBook(storage),obsolete=new BiomeBook(storage),plan=new BiomePlan(current,4567);
check.equal(current.meter[12],999);check.equal(current.count,13);check.equal(plan.id(0),12);
check.equal(plan.credit(0,.5),null);check.equal(plan.credit(.5,1),13);
const next=plan.epochs.at(-1).start;
check(next>=1+BIOME_PREFETCH);
check.equal(plan.id(next-.01),12);check.equal(plan.id(next),13);
check.equal(current.count,14);check.equal(current.meter[12],1000);check(storage.values.has(BIOME_COASTAL_KEY));
check.equal(storage.getItem(BIOME_EXPANSION_KEY),JSON.stringify(old));
current.toggle(12);current.choose(13);
obsolete.forward(12,.19);obsolete.save();
storage.setItem(BIOME_EXPANSION_KEY,JSON.stringify({...old,meter:Array(13).fill(1)}));
const again=new BiomeBook(storage);
check.equal(again.count,14);check.equal(again.hold,13);check.equal(again.auto,false);
check.equal(again.enabled[12],false);check.equal(again.meter[12],1000);
const completed=new BiomeBook(memory([[BIOME_EXPANSION_KEY,JSON.stringify({...old,meter:Array(13).fill(1000)})]]));
check.equal(completed.meter[12],1000);check.equal(completed.forward(12,.02),13);
function routeFor(seed,id){
 const route=makeRoute(seed);
 const book=new BiomeBook(memory([[BIOME_COASTAL_KEY,JSON.stringify({count:14,hold:id,auto:false})]]));
 route.biomeOffset=0;route.biome=new BiomePlan(book,seed);
 return route;
}
const maximum=[0,0,0],members=new Set(),archLods=[0,0,0],calls=[];
const emit=ubBlenderProp;
globalThis.ubBlenderProp=(m,key,lod,...transform)=>{
 const n=emit(m,key,lod,...transform);
 if(key==='reefArch'&&n){archLods[lod]++;calls.push({lod,transform});}
 return n;
};
for(const seed of [1,137,70311,63022,140027])for(let i=0;i<12;i++){
 const r=routeFor(seed,BIOME_UNDERWATER);
 const output=withRoute(r,()=>{
  const near=new UMesh(),far=new UMesh(),floor=new UMesh(),valley=uValleySection(i,seed);
  calls.length=0;
  u27Render('near',near,i,seed,BIOME_UNDERWATER);
  u27Render('far',far,i,seed,BIOME_UNDERWATER);
  if(i===1||calls.length){
    check.equal(calls.length,2);
    check.equal(calls[0].lod,2);check(calls[1].lod<2);
    check.deepEqual(calls[0].transform,calls[1].transform,'the same two feet at each tier');
    const [p,yaw,w,h,depth]=calls[0].transform;
    check(Math.abs(p[0]-center(i*16+8))>4.4+Math.hypot(w,depth)*.5);
  }
  uTrailChunk(floor,i);
  for(const m of [near,far,floor,valley]){
    check(m.vertices.every(Number.isFinite));
    check(m.triangles>0);
  }
  for(const phase of [near,far,valley]){
    const j=[near,far,valley].indexOf(phase);
    maximum[j]=Math.max(maximum[j],phase.triangles);
    check(phase.triangles<=[u27Limits.near,u27Limits.far,u27Limits.valley][j]);
  }
  for(let n=11;n<near.vertices.length;n+=12)members.add(Math.floor(near.vertices[n])%32);
  return near.vertices.slice(0,240);
 });
 if(i===2&&seed===1){
  const before=output;
  check.deepEqual(before,withRoute(routeFor(seed,13),()=>{const m=new UMesh();u27Render('near',m,2,seed,13);return m.vertices.slice(0,240);}));
  const different=withRoute(routeFor(2,13),()=>{const m=new UMesh();u27Render('near',m,2,2,13);return m.vertices.slice(0,240);});
  check.notDeepEqual(before,different);
 }
}
globalThis.ubBlenderProp=emit;
check.equal(archLods[2],15);check(archLods.every(n=>n>0));
check(members.has(27)&&members.has(28));check.deepEqual([...members].sort(),[27,28]);
// Simulate the original four-prop pack and check the fallback mound.
withRoute(routeFor(137,13),()=>{
 const parts=UNDERBOUGH_BLENDER_PROPS.parts,arch=parts.reefArch;
 const proxy=()=>{const m=new UMesh();u27Render('far',m,1,137,13);return m;};
 const featured=proxy();
 delete parts.reefArch;
 try{
   const fallback=proxy();
   check.equal(fallback.triangles,featured.triangles-arch[0].f.length/3+30);
   check(fallback.vertices.every(Number.isFinite));
 }finally{parts.reefArch=arch;}
 check.deepEqual(proxy().vertices,featured.vertices);
});
const shoal=uUnderwaterShoal();
// Each of the 21 current fish has 30 body faces, two pectorals, four eye
// and four forked-tail faces and a dorsal fin. Check the bend channel on
// each individual fish as well as the exact released geometry budget.
const perFish=30+2+4+4+1;
check.equal(shoal.triangles,21*perFish);check(shoal.vertices.every(Number.isFinite));
for(let fish=0;fish<21;fish++){
 const a=shoal.vertices.subarray(fish*perFish*36,(fish+1)*perFish*36);
 check(a.every((v,i)=>i%12!==11||Math.floor(v)%32===29));
 check(a.some((v,i)=>i%12===10&&v===0)&&a.some((v,i)=>i%12===10&&v>.5));
}
const r=routeFor(137,13);
const source=trailAtmosphere(0,20,137),sea=biomeAtmosphere(trailAtmosphere(0,20,137),r,20);
check.equal(sea.rain,source.rain);check.equal(sea.marine[0],1);check.equal(sea.airLabel,'Submerged');
check(sea.marine[1]>5&&sea.marine[1]<16);check.equal(sea.biomeSound[2],0);
const dry=biomeAtmosphere(trailAtmosphere(0,20,137),routeFor(137,12),20);check.equal(dry.marine,undefined);
let wetEdge=0,last=-.01;
const legacy=new BiomeBook(storage);
legacy.automatic(true);
const section=new BiomePlan(legacy,42);
section.epochs=[{start:0,order:[12,13,12]}];
r.biome=section;const seam=BIOME_SPAN;
for(let z=seam-36;z<=seam+36;z+=.25){
 const p=biomeAtmosphere(trailAtmosphere(0,z,r.seed),r,z);
 const v=p.marine?.[0]??0;
 check(v>=last-1e-10);check(v-last<.03);
 last=v;if(v>0&&v<1)wetEdge++;
}
check(wetEdge>200);
const activeSky=uAtmosphereSky.camera(1024,576,{eye:[0,0,0],target:[0,0,1],weather:sea});
const drySky=uAtmosphereSky.camera(1024,576,{eye:[0,0,0],target:[0,0,1],weather:source});
const pixels=uAtmosphereSky.skyField(),colors=[];
for(const x of [-.67,-.23,-.16,.09,.38,.55]){
 const y=.43,z=Math.sqrt(1-x*x-y*y),wet=uAtmosphereSky.shadeSky(pixels,x,y,z,activeSky);
 check.notEqual(wet,uAtmosphereSky.shadeSky(pixels,x,y,z,drySky));colors.push(wet);
}
check(new Set(colors).size>=5);
JSON.stringify({maximum,archLods,vertices:shoal.triangles*3,wetEdge,colorSamples:colors.length});
`,ctx);
console.log('Underwater save upgrade, exact metre boundary, isolated light field, seeded ecology budgets and safe compact fish:',data);
