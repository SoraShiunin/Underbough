// Local, headless geometry audit for machine edits. Inspect actual mesh vertices
// and terrain facets. This module is never embedded in the game client.
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const root=path.resolve(__dirname,'..','..');
const {data,region,short}=JSON.parse(fs.readFileSync(0,'utf8'));
const context=require('../../tests/blood-host.cjs').context({atob,TextDecoder,TextEncoder,performance,recipe:data,only:region,summary:short});
const modules=fs.readFileSync(path.join(root,'build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1];
for(const [,file] of modules.matchAll(/"([^"]+\.js)"/g)){
  if(['images.js','sound.js','main.js'].includes(file))continue;
  const source=file==='journey-data.js'?'const U_JOURNEY = recipe;':fs.readFileSync(path.join(root,'src',file),'utf8');
  vm.runInContext(source,context,{filename:file});
}

function inspect(){
  const cfg=recipe.render,seed=137;
  const result={ok:true,seed,regions:0,sites:0,models:0,placements:0,groups:0,maxFull:0,maxReduced:0,
    farTreesBase:0,farTrees:0,habitatMeshes:0,maxHabitat:[0,0,0],clearingMeshes:0,
    maxClearing:[0,0],errors:[],warnings:[]};
  const rows=[];
  const issue=(fatal,kind,id,n,info)=>{
    (fatal?result.errors:result.warnings).push({kind,biome:id,site:n,...info});
    if(fatal)result.ok=false;
  };
  // Weld connected faces, compute their boxes and test for physical support.
  // An isolated part separated from all touching parts and the bank is
  // flagged. Overlapping boxes are conservative evidence, not proof.
  const key=(a,i)=>Math.round(a[i]*1000)+','+Math.round(a[i+1]*1000)+','+Math.round(a[i+2]*1000);
  function islands(mesh,id,n,ground,reduced){
    const a=mesh.vertices,h=new Map(),index=new Int32Array(mesh.triangles);
    function find(i){while(index[i]!==i){i=index[i]=index[index[i]]}return i}
    for(let i=0;i<index.length;i++){
      index[i]=i;
      for(let j=i*36;j<i*36+36;j+=12){
        const k=key(a,j),old=h.get(k);
        if(old==null)h.set(k,i);else index[find(i)]=find(old);
      }
    }
    const parts=new Map();
    for(let i=0;i<index.length;i++){
      const group=find(i);
      if(!parts.has(group))parts.set(group,{lo:[Infinity,Infinity,Infinity],hi:[-Infinity,-Infinity,-Infinity],base:[],faces:0});
      const g=parts.get(group);g.faces++;
      for(let j=i*36;j<i*36+36;j+=12){
        if(a[j+1]<g.lo[1])g.base=[a[j],a[j+1],a[j+2]];
        for(let l=0;l<3;l++){g.lo[l]=Math.min(g.lo[l],a[j+l]);g.hi[l]=Math.max(g.hi[l],a[j+l])}
      }
    }
    const eps=cfg.footTolerance,queue=[],detached=new Set();
    for(const g of parts.values()){
      const [x,y,z]=g.base;
      const delta=y-ground.world(x,z,z,x-center(z))[1];
      if(delta<=eps)queue.push(g);
      else detached.add(g);
    }
    result.groups+=parts.size;
    while(queue.length&&detached.size){
      const a=queue.pop();
      next:for(const b of detached){
        for(let i=0;i<3;i++)if(a.lo[i]>b.hi[i]+eps||b.lo[i]>a.hi[i]+eps)continue next;
        detached.delete(b);queue.push(b);
      }
    }
    for(const g of detached){
      const base=g.base.map(p=>+p.toFixed(2));
      issue(g.faces>8,'possible-float',id,n,{base,faces:g.faces,reduced});
    }
    return parts.size;
  }
  // The packed sculpture is only the first part of the cost. Run the same
  // socket growth, atlas replacement and colour code as the client.
  if(only==null)for(const key of Object.keys(globalThis.UnderboughHabitats.models)){
    for(let lod=0;lod<3;lod++)for(const garden of [false,true]){
      const m=UWild.meshFor(key,lod,garden),size=m.triangles;
      result.habitatMeshes++;
      result.maxHabitat[lod]=Math.max(result.maxHabitat[lod],size);
      if(!(size>0&&size<=[450,1600,3200][lod])||!m.vertices.every(Number.isFinite))
        issue(true,'habitat-mesh',null,null,{key,lod,garden,size});
    }
  }
  for(let id=0;id<recipe.regions.length;id++){
    if(only!=null&&only!==id)continue;
    const r=UTraverse.enable(makeRoute(seed)),row=recipe.regions[id];
    r.biome=new BiomePlan({order:()=>[id]},seed);r.biomeOffset=0;
    setRoute(r);result.regions++;
    const ground=uNaturalBank(true);
    for(let i=0;i<3;i++){
      const q=UTraverse.section(r,i*recipe.route.landmarkSpacing);
      q.site=true;q.shape=row.sites[i];q.split=false;q.v=i;
      refreshContacts(r,q.z);
      const record={id,variant:i,name:q.shape.title,triangles:[],islands:[]};result.sites++;
      for(const small of [false,true]){
        const {mesh,veil}=USites.build(q,small,small);
        const size=mesh.triangles+(veil?.triangles||0);
        result.models++;record.triangles.push(size);
        const name=small?'maxReduced':'maxFull';
        result[name]=Math.max(result[name],size);
        if(!size||size>(small?cfg.maxSmallTriangles:cfg.maxSiteTriangles))issue(true,'triangles',id,i,{small,size});
        if(!mesh.vertices.every(Number.isFinite)||veil&&!veil.vertices.every(Number.isFinite)){
          issue(true,'non-finite',id,i,{small});continue;
        }
        record.islands.push(islands(mesh,id,i,ground,small));
      }
      rows.push(record);
    }
    const q={...UTraverse.section(r,1),site:false,shape:null,split:true,secret:true};
    refreshContacts(r,q.z);
    for(const small of [false,true]){
      const {mesh}=USites.build(q,small,small);
      if(!mesh.vertices.every(Number.isFinite))issue(true,'invalid-gallery',id,1,{small});
      if(mesh.triangles>(small?cfg.maxSmallTriangles:cfg.maxSiteTriangles))
        issue(true,'gallery-triangles',id,1,{small,size:mesh.triangles});
      const field=small?'maxSmallGallery':'maxGallery';
      result[field]=Math.max(result[field]||0,mesh.triangles);
    }
    // Probe the authored and procedural foreground on one complete initial
    // cycle. Look up the actual foot independently from the placement pose.
    refreshContacts(r,123);
    for(let i=0;i<24;i++){
      UWild.layout(r,i,seed,id,(key,z,x,p)=>{
        const gap=p[1]-ground(z,x)[1];result.placements++;
        if(!Number.isFinite(gap)||gap>cfg.footTolerance)issue(true,'floating-placement',id,i,{key,z,x,gap});
      });
    }
    // Sample both visibility ranges of an actual landmark reservation.
    // Small plants stay in the near tail and the same tall fringe must
    // survive the transition, down to its world positions and materials.
    const cell=Math.floor(UTraverse.section(r,0).z/16);
    for(const garden of [false,true]){
      const pair=[false,true].map((far,index)=>{
        const m=new UMesh();m.garden=garden;m.habitatId=id;
        UUnderstory.details(m,cell,seed,id,far,true);
        result.clearingMeshes++;
        result.maxClearing[index]=Math.max(result.maxClearing[index],m.triangles);
        if(!m.vertices.every(Number.isFinite)||far&&m.triangles>u27Limits.far)
          issue(true,'clearing-mesh',id,cell,{garden,far,size:m.triangles});
        return m;
      });
      if(pair[0].understory!==pair[1].triangles*3||
          !pair[1].vertices.every((x,j)=>x===pair[0].values[j]))
        issue(true,'clearing-transition',id,cell,{garden});
    }
    for(let i=0;i<3;i++)for(const cards of [false,true]){
      const m=new UMesh(512);m.garden=true;m.habitatId=id;m.impostors=cards&&cfg.impostors;
      if(id)uBiomeDistance(m,i,seed,id);else uForestDistance(m,i,seed);
      if(!m.vertices.every(Number.isFinite))issue(true,'invalid-foliage',id,i,{cards});
      result[cards?'farTrees':'farTreesBase']+=m.triangles;
    }
  }
  if(!summary)result.rows=rows;
  return result;
}
const stats=vm.runInContext('('+inspect.toString()+')()',context);
process.stdout.write(JSON.stringify(stats));
