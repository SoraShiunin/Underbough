// Run from the checkout with node tests/redwood-strata.cjs. No browser or sponsor credentials.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const assert=require('node:assert/strict');
const root=path.join(__dirname,'..');
const files=['route','biomes','spatial-renderer','spatial-surface','spatial-landscape','spatial-trail','spatial-hollow-passage','hollow-shaft'];
// A single module scope keeps the geometry stress test cheap in Node.
// The game registers its own UMesh on the supplied private global object.
const source=files.map(f=>fs.readFileSync(path.join(root,'src',f+'.js'),'utf8')).join('\n');
const exercise=vm.compileFunction(source+'\nconst {UMesh}=globalThis;\n'+`
const all={'redwood-passage-bark.webp':1,'redwood-wet-slate.webp':1};
const counters={openings:0,left:0,right:0,crossTile:0,chunks:0,triangles:0,shared:0,coordinateRepeats:0,
  maxResidual:0,falls:0,bypass:0,unrelated:0};
const render=(n,assets)=>{
  uPassageDecoded(assets);const m=new UMesh();uTrailChunk(m,n);return m;
};
const controls={'redwood-passage-bark.webp':1};
const matt=(x)=>Math.floor(x+.0001)%32;
const skins=new Set();
for(let id=1;id<=96;id++){
  const seed=id===1?70311:Math.imul(id,0x9110a31d)>>>0;
  const r=setRoute(makeRoute(seed));r.passageArt=true;
  const o=sectionContacts(r,1).find(x=>x.kind==='hole'),l=o.length*U_TRAIL_HOLE_SCALE;
  const lo=Math.floor((o.z-l)/SCENE_CHUNK),hi=Math.floor((o.z+l)/SCENE_CHUNK);
  counters.openings++;counters[o.x<0?'left':'right']++;counters.crossTile+=+(lo!==hi);
  const hits=new Map(),initial=JSON.stringify(r);
  for(let n=lo;n<=hi;n++){
    const m=render(n,all),v=m.vertices,ctrl=render(n,controls),a=ctrl.vertices;
    check.equal(m.triangles,ctrl.triangles,'same geometric workload');counters.triangles+=m.triangles;
    check(v.every(Number.isFinite));
    let painted=0;
    for(let i=0;i<v.length;i+=12){
      for(let j=0;j<6;j++)check.equal(v[i+j],a[i+j],'positions and normals remain exact');
      if(matt(v[i+11])!==26)continue;
      painted++;
      const key=v.slice(i,i+3).map(x=>x.toFixed(7)).join(':');
      const p=v.slice(i+6,i+12),q=hits.get(key);
      if(q){
        counters.shared++;const du=p[3]-q[3],wrap=Math.round(du);
        if(wrap!==0)counters.coordinateRepeats++;
        p[3]-=wrap;
        const residual=Math.max(...p.map((x,j)=>Math.abs(x-q[j])));
        counters.maxResidual=Math.max(residual,counters.maxResidual);
        check(residual<1e-6,'misaligned tint, mineral blend or UV at a shared shaft vertex: '+key+' '+residual);
      }else hits.set(key,p);
    }
    check(painted>0);counters.chunks++;
    if(id<=6)check.deepEqual(m.vertices,render(n,all).vertices,'regeneration is stable');
  }
  check.equal(JSON.stringify(r),initial,'no active-route, seed or contact mutation');
  const first=uPassageStratum(r,o,.77);
  skins.add([first.u,first.v].join('/'));
  const entry=hollowContact(o,o.z-l-1,o.x,o.z+l+1,o.x);
  check(entry!==null);check.equal(hollowContact(o,o.z-l-1,0,o.z+l+1,0),null);counters.bypass++;
  const descent=()=>{const d=shaftDrop(o,{rot:0,vx:0,speed:id%2?37:11},{z:o.z-l-1+(2*l+2)*entry,x:o.x},[0,0,0],r);
    const run=[]; for(let i=0;i<240;i++){const next=stepShaft(d,1/120,id%2?-1:1,1);
      run.push([d.age,...d.position,...d.velocity,d.bounces]);if(next)return {run,next};}
    throw Error('did not reach generated lower trail');};
  uPassageDecoded(all);const fall=descent();uPassageDecoded(controls);check.deepEqual(fall,descent(),'handoff and every sampled fall tick are unchanged');counters.falls++;
  if(id<=6){
    r.passageArt=false;check.deepEqual(render(lo,all).vertices,render(lo,controls).vertices);counters.unrelated++;
    r.passageArt=true;
    for(const mode of [1,2,7]){
      r.biome=new BiomePlan(new BiomeBook({getItem:()=>JSON.stringify({count:11,auto:false,hold:mode}),setItem(){}}),seed);
      r.biomeOffset=0;
      check.equal(uPassageMouth(r,o),false);
      check.deepEqual(render(lo,all).vertices,render(lo,controls).vertices,'other biomes are unchanged');counters.unrelated++;
    }
    r.biome=null;r.depth=1;
    check.deepEqual(render(lo,all).vertices,render(lo,controls).vertices,'the new course is unchanged');counters.unrelated++;
  }
}
uPassageDecoded({'redwood-wet-slate.webp':1});check(!uSinkSlate);
uPassageDecoded(controls);check(!uSinkSlate);
check.equal(skins.size,counters.openings);check(counters.coordinateRepeats>=96&&counters.crossTile>20);
console.log(JSON.stringify({...counters,uniqueFields:skins.size}));
`,['globalThis','check','UBlood']);
exercise({},assert,require('./blood-host.cjs').create());
