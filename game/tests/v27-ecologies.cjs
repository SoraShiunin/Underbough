const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),c=require('./blood-host.cjs').context({check:assert,console});
const build=fs.readFileSync(path.join(root,'build.py'),'utf8');
const ordered=[...build.match(/MODULES = \(([\s\S]*?)\)/)[1].matchAll(/"([^"]+\.js)"/g)].map(m=>m[1]);
for(const filename of ordered.filter(f=>!['images.js','sound.js','main.js'].includes(f))){
  vm.runInContext(fs.readFileSync(path.join(root,'src',filename),'utf8'),c,{filename});
}
vm.runInContext(`
const signed=new Set(u27Ecologies.keys()),maxRows=[];
for(let id=0;id<11;id++)check(signed.has(id),'each of the eleven biomes has its own registered artwork: '+id);
const storage=id=>({getItem:()=>JSON.stringify({count:11,auto:false,hold:id}),setItem(){}});
const row='id seed cell peak-near-delta peak-proxy-delta peak-valley-delta';
console.log(row);
for(let id=0;id<11;id++){
  const out=[0,0,0];let unique=new Set();
  for(const seed of [70311,63518,83871]){
    const route=makeRoute(seed);
    route.biomeOffset=0;route.biome=new BiomePlan(new BiomeBook(storage(id)),seed);
    setRoute(route);
    for(const i of [1,2,4,6,9,13,18,24,31]){
      const modules=u27Ecologies.get(id),phase=['near','far','valley'];
      for(let j=0;j<phase.length;j++){
        const part=modules[phase[j]];if(!part)continue;
        const a=new UMesh(),b=new UMesh();
        const s=j===0?new UMesh():undefined,w=j===0?[]:undefined;
        const aa=u27Render(phase[j],a,i,seed,id,s,w),bb=u27Render(phase[j],b,i,seed,id,s,w);
        check.equal(aa,bb);check.deepEqual(a.vertices,b.vertices,'art is exactly seed repeatable');
        check(a.vertices.every(Number.isFinite));
        if(aa)unique.add(JSON.stringify([a.min,a.max,aa]));
        out[j]=Math.max(out[j],aa);
      }
    }
  }
  check(unique.size>=2,'actual artwork appears in more than one layout: biome '+id);
  maxRows.push(out);
}
console.log('Maximum integrated additions in test scene cells per biome:',JSON.stringify(maxRows));
const oldRoute=setRoute(makeRoute(70311)),a=new UMesh();
check.equal(u27Render('near',a,0,70311,0,new UMesh(),[]),0,'legacy timed route cannot add Redwood landmarks');
const r=makeRoute(70311);r.trailheadArt=true;setRoute(r);
for(let i=0;i<8;i++){const m=new UMesh();u27Render('near',m,i,70311,0,new UMesh(),[]);check(m.triangles<=260);}
const legacy=makeRoute(4193);legacy.biomeOffset=0;legacy.biome=new BiomePlan(new BiomeBook(storage(8)),4193);setRoute(legacy);
const far=new UMesh();uBiomeDistance(far,3,4193,8);const before=far.triangles;
check.equal(before,504);
u27Render('far',far,3,4193,8);check(far.triangles<=519,'Bamboo regression keeps strict middle LOD gate');
`,c);
console.log('All eleven biome-specific modules, authored placement variation, legacy trail isolation, and the original Bamboo budget verified.');
