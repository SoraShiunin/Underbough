const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const files=[...fs.readFileSync(path.join(root,'build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1].matchAll(/"([^"]+\.js)"/g)].map(m=>m[1]);
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of files.filter(x=>!['main.js','images.js','sound.js'].includes(x))) {
  vm.runInContext(fs.readFileSync(path.join(root,'src',f),'utf8'),ctx,{filename:f});
}
const result=vm.runInContext(`
const storage=initial=>({data:new Map(initial||[]),getItem(k){return this.data.get(k)??null;},setItem(k,v){this.data.set(k,v);}});
const base={count:11,meter:Array(10).fill(1000).concat(999),enabled:Array(11).fill(true),auto:true,hold:3};
const v1=JSON.stringify(base);
const prefs=storage([[BIOME_KEY,v1]]),book=new BiomeBook(prefs),stale=new BiomeBook(prefs);
check.equal(book.count,11);check.equal(book.meter[10],999);check.equal(book.hold,3);
check.equal(book.order(777)[0],10);check.deepEqual(book.enabled.slice(11,13),[false,false]);
check(!book.enabled.slice(13).some(Boolean),'a legacy save never enables undiscovered later biomes');
const plan=new BiomePlan(book,777);
check.equal(plan.credit(0,.5),null);check.equal(book.count,11);
check.equal(plan.credit(.5,1),11);check.equal(book.count,12);
check.equal(prefs.getItem(BIOME_KEY),v1,'migration does not rewrite the v36 record');
const saved=JSON.parse(prefs.getItem(BIOME_EXPANSION_KEY));
check.equal(saved.count,12);check.equal(saved.enabled[11],true);check.equal(saved.meter[10],1000);
const first=plan.epochs.at(-1).start;
check(first>=BIOME_PREFETCH);check.equal(plan.id(first-.01),10);check.equal(plan.id(first),11);
check.equal(plan.credit(first,first+999),null);check.equal(book.count,12);
check.equal(plan.credit(first+999,first+1000),12);check.equal(book.count,13);
const second=plan.epochs.at(-1).start;
check.equal(plan.id(second-.01),11);check.equal(plan.id(second),12);
const replay=new BiomeBook(prefs);
check.equal(replay.count,13);check.equal(replay.meter[11],1000);check.equal(replay.meter[12],0);
check(replay.toggle(12));check(!replay.order(777).includes(12));
check(replay.choose(11));check.deepEqual(replay.order(777),[11]);
stale.forward(10,.25);stale.save();
check.equal(new BiomeBook(prefs).count,13);check.equal(new BiomeBook(prefs).hold,11);
prefs.setItem(BIOME_KEY,JSON.stringify({count:1,meter:[99]}));
const current=new BiomeBook(prefs);check.equal(current.count,13);check.equal(current.enabled[12],false);
check.equal(current.auto,false);check.deepEqual(current.order(777),[11]);
const complete={...base,meter:Array(11).fill(1000),auto:false,hold:10};
const other=storage([[BIOME_KEY,JSON.stringify(complete)]]);
const previous=new BiomeBook(other),pin=new BiomePlan(previous,123);
check.equal(previous.meter[10],1000);check.equal(previous.count,11);
check.equal(pin.credit(0,.01),11);check.equal(pin.id(800),10,'existing manual pin still honored');
check(previous.choose(11));check.equal(previous.forward(11,999),null);
check.equal(previous.forward(11,1),12);check.equal(new BiomeBook(other).count,13);

function routeFor(seed,id,limit=Infinity){
  const r=makeRoute(seed,0,limit);
  if(id!=null){const b=new BiomeBook(storage([[BIOME_EXPANSION_KEY,JSON.stringify({count:13,hold:id,auto:false})]]));
    r.biome=new BiomePlan(b,seed);r.biomeOffset=0;}
  return r;
}
const finite=m=>m.vertices.every(Number.isFinite);
const max={11:[0,0,0],12:[0,0,0]},proof={};
for(const id of [11,12]){
  const collect=(seed,i)=>withRoute(routeFor(seed,id),()=>{
    const n=new UMesh(),f=new UMesh(),c=uValleySection(i,seed),t=new UMesh(),d=new UMesh(),marks=[];
    u27Render('near',n,i,seed,id,new UMesh(),marks);u27Render('far',f,i,seed,id);
    uTrailChunk(t,i);uTrailDistance(d,i);
    check([n,f,c,t,d].every(finite),'new ecology vertex/UV/material channels are finite');
    check(n.triangles<=u27Limits.near&&f.triangles<=u27Limits.far&&c.triangles<=u27Limits.valley);
    check(n.triangles>10&&f.triangles>0&&c.triangles>200);
    check(n.vertices.every((v,k)=>k%12!==11||id===11||Math.floor(v)%32===24),'basalt draws the stone atlas');
    const [a,b]=uTrailCreek((i+.5)*16);check(b>a&&b<=23.50001);
    const p0=uTrailBanks(i*16,1),p1=uTrailBanks((i+1)*16,1);
    check([p0,p1].every(p=>p.every((v,k)=>k===0||v.insideBank>p[k-1].insideBank)),'monotone bank rows');
    for(let k=0;k<3;k++)max[id][k]=Math.max(max[id][k],[n,f,c][k].triangles);
    return n.vertices;
  });
  const a=collect(70311,2);check.deepEqual(a,collect(70311,2));check.notDeepEqual(a,collect(63022,2));
  for(const seed of [1,137,70311])for(let i=0;i<14;i++)collect(seed,i);
  proof[id]=max[id];
}
withRoute(routeFor(70311,null,1100),()=>{const n=new UMesh();check.equal(u27Render('near',n,2,70311,11),0);check.equal(n.triangles,0);});
JSON.stringify(proof);
`,ctx);
console.log('13 biomes, legacy settings and rollback isolation, exact 1000 m chain, auto/hold, seeded geometry, budget and fixed trial isolation:',result);
