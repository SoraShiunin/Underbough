const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const c=require('./blood-host.cjs').context({check:assert,console});
// Use the shipped artist registry. A coastal opening can have no base
// outcrop, while its matching heath and reef meshes still occupy the cell.
const spec=fs.readFileSync(path.join(__dirname,'../build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1];
for(const [,f] of spec.matchAll(/"([^"]+\.js)"/g)){
  if(!['main.js','images.js','sound.js'].includes(f))
    vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),c,{filename:f});
}
vm.runInContext(`
const storage=(id,auto=false)=>({getItem:()=>JSON.stringify({count:11,auto,hold:id}),setItem(){}});
const meshFor=(id,seed,index)=>{
  const book=new BiomeBook(storage(id)),route=setRoute(makeRoute(seed)),terrain=new UMesh(),near=new UMesh(),far=new UMesh();
  route.biomeOffset=0;route.biome=new BiomePlan(book,seed);
  uTrailChunk(terrain,index);uBiomeScenery(near,index,seed,id,new UMesh(),[]);uBiomeDistance(far,index,seed,id);
  u27Render('near',near,index,seed,id,new UMesh(),[]);u27Render('far',far,index,seed,id);
  const vale=uValleySection(Math.floor(index/3),seed);
  for(const m of [terrain,near,far,vale])check(m.vertices.length&&m.vertices.every(Number.isFinite));
  const mats=terrain.vertices.filter((n,i)=>i%12===11).map(x=>Math.floor(x+.0001)%32);
  if(id===6)check(!mats.includes(5),'dry gorge is never rendered as an open ditch');
  if(id)check(mats.some(n=>n>=13&&n<=20),'real biome floor and trail materials ship with the mesh');
  return [terrain,near,far,vale];
};
const peaks=[0,0,0,0];
console.log("Biome | seed | scene chunk | terrain | near | middle | far valley");
for(let id=1;id<=10;id++){
  const a=meshFor(id,83191,5),b=meshFor(id,83191,5),different=meshFor(id,63518,8);
  console.log(id,83191,5,...a.map(m=>m.triangles));
  console.log(id,63518,8,...different.map(m=>m.triangles));
  for(let n=0;n<4;n++){
    check.deepEqual(a[n].vertices,b[n].vertices);
    check.notDeepEqual(a[n].vertices,different[n].vertices,'procedural terrain, flora and horizon vary with seed and station');
    peaks[n]=Math.max(peaks[n],a[n].triangles,b[n].triangles,different[n].triangles);
  }
}
check(peaks[1]<5500&&peaks[2]<520&&peaks[3]<1800,'the near/middle/far scene has a bounded complexity budget');
const route=setRoute(makeRoute(51622));route.biomeOffset=0;route.biome=new BiomePlan(new BiomeBook(storage(0,true)),route.seed);
for(let next=1;next<11;next++){
  const seam=next*BIOME_SPAN,a=uTrailCreek(seam-.0001),b=uTrailCreek(seam+.0001);
  check(Math.abs(b[0]-a[0])<.009&&Math.abs(b[1]-a[1])<.009,'streambed across the procedural biome seam is continuous');
}
reporting=peaks;
`,c);
console.log('10 biomes: finite seeded near/middle/distant geometry and continuous procedural rills:',c.reporting);
