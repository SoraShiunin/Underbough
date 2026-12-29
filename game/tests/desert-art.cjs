const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.join(__dirname,'..');
const files=[...fs.readFileSync(path.join(root,'build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1].matchAll(/"([^"]+\.js)"/g)].map(m=>m[1]);
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of files.filter(x=>!['main.js','images.js','sound.js'].includes(x))) {
  vm.runInContext(fs.readFileSync(path.join(root,'src',f),'utf8'),ctx,{filename:f});
}
const result=vm.runInContext(`
const ids=[BIOME_DUNES,BIOME_BADLANDS,BIOME_SALT];
check.deepEqual(ids,[14,15,16]);check.equal(BIOMES.length,17);
const v37=JSON.stringify({count:13,enabled:Array(13).fill(true),meter:Array(12).fill(1000).concat(999),auto:true,hold:12});
const data=new Map([[BIOME_EXPANSION_KEY,v37]]);
const disk={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
const saved=new BiomeBook(disk);
for(let id=12;id<16;id++){
  const plan=new BiomePlan(saved,70311),needed=BIOME_GOAL-saved.meter[id];
  check.equal(plan.id(0),id);
  check.equal(plan.credit(0,needed-.5),null);
  check.equal(plan.credit(needed-.5,needed),id+1);
  check.equal(plan.id(plan.epochs.at(-1).start),id+1);
  check.equal(new BiomeBook(disk).count,id+2);
}
check.equal(data.get(BIOME_EXPANSION_KEY),v37,'the v37 save survives all four unlocks');
check.equal(saved.choose(BIOME_SALT),true);
const loaded=new BiomeBook(disk);
check.equal(loaded.count,BIOMES.length);check.equal(loaded.hold,BIOME_SALT);check.equal(loaded.auto,false);
const storage=value=>({getItem:()=>JSON.stringify(value),setItem(){}});
const make=(seed,id)=>{
  const r=makeRoute(seed);
  if(id!==null){r.biome=new BiomePlan(new BiomeBook(storage({count:17,auto:false,hold:id})),seed);r.biomeOffset=0;}
  return r;
};
const finite=m=>m.vertices.every(Number.isFinite);
const stats={},ridge=[];
let springSamples=0;
for(const id of ids){
  const marks=new Set(),max=[0,0,0],fingerprints=[];
  for(const seed of [137,70311])for(const i of [1,2,6,14]){
    withRoute(make(seed,id),()=>{
      const z=16*i+8,land=biomeAtmosphere(trailAtmosphere(17,z,seed),activeRoute,z);
      check.equal(land.aridity,1);
      check(Object.values(land).flat().filter(v=>typeof v==='number').every(Number.isFinite));
      check(v26Rill(z)<.08,'desert contains a dry channel, not the forest creek');
      const [a,b]=uTrailCreek(z);check(b>a&&b<=23.50001);
      for(const row of [uTrailBanks(16*i,-1),uTrailBanks(16*i,1)])check(row.every((p,k)=>!k||p.insideBank>row[k-1].insideBank));
      const n=new UMesh(),f=new UMesh(),c=uValleySection(i,seed),s=new UMesh();
      u27Render('near',n,i,seed,id);u27Render('far',f,i,seed,id);uTrailGround(s,z,z+2);
      check([n,f,c,s].every(finite));
      check(n.triangles<=u27Limits.near&&f.triangles<=u27Limits.far&&c.triangles<=u27Limits.valley);
      for(let j=11;j<s.vertices.length;j+=12){
        const m=s.vertices[j],kind=Math.floor((m%1)*6.25+.001);
        if(Math.floor(m)%32===5){
          const spring=uDuneSpring(z+1,seed);
          check(id===BIOME_DUNES&&spring,'only a dune spring may add water');
          check.equal(m,37,'spring water carries surface coordinates');
          check(Math.abs(s.vertices[j-10]-spring.level-.012)<.0001,'water meets the spring plane');
          check.equal(s.vertices[j-7],1,'spring normal is up');
          springSamples++;
          continue;
        }
        check.equal(Math.floor(m)%32,31);
        check.equal(kind,id-14,'variant must remain constant across every triangle');
        marks.add(kind);
      }
      const repeat=new UMesh();u27Render('near',repeat,i,seed,id);
      check.deepEqual(n.vertices,repeat.vertices,'scenery is deterministic');
      fingerprints.push(JSON.stringify(n.vertices.slice(-96)));
      for(let k=0;k<3;k++)max[k]=Math.max(max[k],[n,f,c][k].triangles);
      const x0=-52,x1=54;
      for(const x of [x0,x1])check.equal(uValleyRidge(z,x,seed),terrainFloor(z,x),'valley joins the actual bank');
      if(i===2&&seed===70311)ridge.push([id,...[63,89,109,141,178,225,370].map(x=>
        Math.round((uValleyRidge(z,x,seed)-terrainFloor(z,54))*10)/10)]);
    });
  }
  check.equal(marks.size,1);check(fingerprints.filter((v,i)=>fingerprints.indexOf(v)===i).length>=4,'different seed and location samples vary');
  stats[id]=max;
}
check(springSamples>0,'seeded dunes include the spring');
// A salt cross-section has real curvature and a single exposed surface.
// Check the seam at each row, on both banks and across section boundaries.
for(const seed of [137,70311])withRoute(make(seed,BIOME_SALT),()=>{
  refreshContacts(activeRoute,0);
  let flat=0;
  for(let i=0;i<16;i++){
    const near=new UMesh(),far=new UMesh();
    uTrailChunk(near,i);uTrailDistance(far,i);
    check(finite(near)&&finite(far));
    if(uTrailHole(i))continue;
    flat++;
    check(near.floorCount/3<=608&&far.triangles<=152,'no rolled edge under the salt');
    for(let z=16*i;z<=16*i+16;z+=2)for(const side of [-1,1]){
      const bank=uTrailBanks(z,side);
      uBankLightNormals(bank,z,side);
      const p=bank.at(side>0?0:-1),x=side*uTrailEdge(z,side);
      check.deepEqual(p.slice(0,8),uTrailVertex(z,x,uTreadHeight(z,x)),'shared position and normal');
    }
  }
  check(flat>=8);
  check.equal(uValleyStride(48),12);
});
withRoute(make(137,BIOME_BADLANDS),()=>check.equal(uValleyStride(0),6));
check(ridge[2].slice(1,6).every(h=>Math.abs(h)<2),'salt flat is nearly level before its distant basin edge');
check(Math.max(...ridge[0].slice(1,6))-Math.min(...ridge[0].slice(1,6))>=4,'dunes have pronounced wind-shaped relief');
check(ridge[1][7]>=12 && stats[15][2]>stats[16][2]+200,'badlands have pronounced tableland relief');
function old(z){return biomeAtmosphere(trailAtmosphere(17,z,137),activeRoute,z);}
withRoute(make(137,0),()=>{check.equal(old(33).aridity,undefined);});
withRoute(make(137,null),()=>{check.equal(old(33).aridity,undefined);});
JSON.stringify({stats,ridge});
`,ctx);
console.log('Three distinct seeded arid meshes, dry banks, exact shelf welds, shore palette, material bands and physical budgets:',result);
