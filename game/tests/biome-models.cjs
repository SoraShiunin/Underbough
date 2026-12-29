const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),ctx=require('./blood-host.cjs').context({check:assert,console});
const specs=fs.readFileSync(path.join(root,'build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1];
for(const [,f] of specs.matchAll(/"([^"]+\.js)"/g)){
  if(!['images.js','sound.js','main.js'].includes(f))
    vm.runInContext(fs.readFileSync(path.join(root,'src',f),'utf8'),ctx,{filename:f});
}
vm.runInContext(`
const storage=(id,auto=false)=>({getItem:()=>JSON.stringify({count:11,auto,hold:id}),setItem(){}});
const pin=(id,seed)=>{const a=makeRoute(seed);a.biomeOffset=0;a.biome=new BiomePlan(new BiomeBook(storage(id)),seed);return setRoute(a);};
const woods=[1,2,4,5,7,8,10], xyz=m=>{const out=new Set();for(let i=0;i<m.vertices.length;i+=12){
  const [x,y,z]=m.vertices.slice(i,i+3);out.add([x,y,z].map(v=>Math.round(v*100000)).join());
}return out;};
const kind=(m,type)=>m.vertices.filter((n,i)=>i%36===11&&Math.floor(n)%32===type).length;
const limits={near:0,middle:0,ridge:0,base:0}, shared={}, station=[];
let instances=0;
for(const seed of [70310,63518,83871])for(const id of woods){
  const r=pin(id,seed);
  for(const i of [1,4,9,13,31]){
    const a=new UMesh(),b=new UMesh(),c=new UMesh(),marks=[];
    uBiomeScenery(a,i,seed,id,new UMesh(),marks);uBiomeDistance(b,i,seed,id);uBiomeDistance(c,i,seed,id);
    check.deepEqual(b.vertices,c.vertices);
    check(kind(b,id===8?3:1)>0,'middistance has solid rooted stems rather than disconnected leaves');
    const near=xyz(a),far=xyz(b),count=[...far].filter(v=>near.has(v)).length;
    check(count>(id===8?36:20),'detail and proxy retain shared woody/leaf coordinates for '+id+' / '+seed+' / '+i+': '+count);
    shared[id]=Math.min(shared[id]??Infinity,count);
    limits.base=Math.max(limits.base,a.triangles);
    check(a.triangles<5250&&b.triangles<=519);
    u27Render('near',a,i,seed,id,new UMesh(),[]);
    u27Render('far',b,i,seed,id);
    const v=uValleySection(Math.floor(i/3),seed);
    limits.near=Math.max(limits.near,a.triangles);limits.middle=Math.max(limits.middle,b.triangles);limits.ridge=Math.max(limits.ridge,v.triangles);
    check(a.triangles<=5499&&b.triangles<=519&&v.triangles<=1799&&marks.length<=160);
    for(const z of [a,b,v])check.equal(z.vertices.length,36*z.triangles);
    instances++;
  }
}
function yOn(p,a,b,c){
  const U=a[0]-c[0],V=b[0]-c[0],W=a[2]-c[2],Y=b[2]-c[2],d=U*Y-V*W;
  if(Math.abs(d)<1e-8)return;
  const X=p[0]-c[0],Z=p[2]-c[2],i=(X*Y-Z*V)/d,j=(Z*U-X*W)/d,k=1-i-j;
  if(Math.min(i,j,k)>=-1e-7)return i*a[1]+j*b[1]+k*c[1];
}
const bank=uNaturalBank(),ids=[0,1,2,3,4,5,6,7,8,9,10];
let grounded=0,ambiguous=0,neighbors=0;
for(const id of ids){
  const seed=810303,r=pin(id,seed),random=stream(887187712+id);
  for(let n=0;n<128;n++){
    const z=8+random()*477,x=(random()<.5?-1:1)*(6.1+random()*39),row=2*Math.floor(z/2);
    const P=bank(z,x), ys=[];
    let exact=false;
    for(const q of [row,row-2,row+2,row-4,row+4]){
      const a=uTrailBanks(q,Math.sign(x)),b=uTrailBanks(q+2,Math.sign(x));
      for(let j=0;j<a.length-1;j++){
        const ys0=yOn(P,a[j],b[j],b[j+1])??yOn(P,a[j],b[j+1],a[j+1]);
        if(ys0!==undefined){ys.push(ys0);if(q===row)exact=true;}
      }
    }
    if(!ys.length){ambiguous++;continue;}
    check(ys.some(y=>Math.abs(y-P[1])<1e-7),'plant anchor lands on a real terrain facet');
    if(!exact)neighbors++;grounded++;
  }
  r.biome.book.choose((id+1)%11);
  const mark=r.biome.schedule(69);
  const live=bank(mark+20,10.4),cold=uNaturalBank()(mark+20,10.4);
  check.deepEqual(live,cold,'a revised biome invalidates prebuilt bank rows');
}
check(grounded>=1390,"more than 98 percent of rough and ordinary bank samples match a real terrain facet");
// Redwood uses its own artist and was historically excluded from the
// woodland budget loop. Include the optional ecology before checking it.
for(const seed of [137,70310,83871]){
  pin(0,seed);
  for(const i of [1,4,9,13,31]){
    const far=new UMesh();uForestDistance(far,i,seed);
    u27Render('far',far,i,seed,0);
    check(far.triangles<=u27Limits.far&&kind(far,1)>0&&kind(far,10)>0);
    const ridge=uValleySection(i,seed);
    check(ridge.triangles<=u27Limits.valley&&ridge.forestStart<ridge.triangles*3);
  }
}
const trial=makeRoute(70310,0,1100,ROUTE_EDITION);setRoute(trial);
check.equal(u27Render('near',new UMesh(),3,70310,0,new UMesh(),[]),0,'legacy timed course stays out of optional biome scatter');
const blend=makeRoute(73515);blend.biomeOffset=0;blend.biome=new BiomePlan(new BiomeBook(storage(0,true)),blend.seed);setRoute(blend);
for(let next=1;next<11;next++)for(const dz of [-39,-20,-7,0,7,20,39]){
  const z=next*BIOME_SPAN+dz,i=Math.floor(z/16),id=biomeId(blend,z);
  const m=new UMesh(),far=new UMesh();
  u27GroundGrowth(m,i,blend.seed,id,192);
  check(m.triangles<193&&m.vertices.every(Number.isFinite));
  if(id)uBiomeDistance(far,i,blend.seed,id);else uForestDistance(far,i,blend.seed);
  u27Render('far',far,i,blend.seed,id);
  check(far.triangles<520,'bounded proxy even across ecology transitions');
  station.push(z);
}
console.log({woodlandCells:instances,limits,shared,grounded,neighbors,ambiguous,stations:station.length});
`,ctx,{filename:'model-fixtures'});
console.log('Seed-shared LODs, real bank contact geometry, transition sampling, budgets and legacy isolation verified.');
