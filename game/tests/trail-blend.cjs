// Run the course builders without a browser or saved player data.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),ctx=require('./blood-host.cjs').context({check:assert,console,performance,AbortController});
const files=fs.readFileSync(path.join(root,'build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1];
for(const name of Array.from(files.matchAll(/"([^"]+\.js)"/g),m=>m[1])){
  if(!['images.js','main.js','sound.js'].includes(name))
    vm.runInContext(fs.readFileSync(path.join(root,'src',name),'utf8'),ctx,{filename:name});
}

function verifyTrail(){
  const key=(a,i=0)=>`${a[i]},${a[i+1]},${a[i+2]}`;
  let joins=0;
  function verify(id,index,hole,step){
    const trail=new UMesh(),bank=new UMesh(),start=index*U_TRAIL_CELL;
    const rows=step===8?[start,start+8,start+16]:uTrailIntervals(index,hole);
    for(let i=1;i<rows.length;i++)uTrailTop(trail,rows[i-1],rows[i],hole);
    for(let z=start;z<start+16;z+=step)uTrailGround(bank,z,z+step,hole?rows:null);
    // Compare the actual triangle streams at GPU precision. Both meshes must
    // use every subdivision, including the ones cut by an off-centre hole.
    const expected=new Map(),edges=new Map(),attrs=new Map();
    for(const side of [-1,1]){
      const keys=rows.map(z=>key(Float32Array.from(uBankEdge(z,side).slice(0,3))));
      for(let i=1;i<keys.length;i++)expected.set(keys[i-1],keys[i]);
      expected.set(keys.at(-1),null);
    }
    for(const mesh of [trail,bank]){
      const a=Float32Array.from(mesh.vertices);
      for(let t=0;t<a.length;t+=36)for(let k=0;k<36;k+=12){
        const i=t+k,here=key(a,i);
        if(!expected.has(here))continue;
        const surface=a.slice(i+3,i+9);
        check.ok(surface.every(Number.isFinite));
        if(attrs.has(here))check.deepEqual(surface,attrs.get(here),`biome ${id}, normal or tint at ${here}`);
        else attrs.set(here,surface);
        if(mesh===trail){
          if(id)check.equal(a[i+9],1,'the outside edge has full bank coverage');
          else check.ok(Math.abs(a[i+11]%1-.81)<1e-5,'timber meets the forest floor');
        }
        const there=key(a,t+(k+12)%36);
        if(!expected.has(there))continue;
        const forward=expected.get(here)===there;
        check.ok(forward||expected.get(there)===here,`biome ${id}, skipped subdivision`);
        const first=forward?here:there;
        if(mesh===trail){
          check.ok(!edges.has(first),'duplicate tread');
          edges.set(first,forward);
        }else{
          check.equal(edges.get(first),!forward,`biome ${id}, unmatched bank edge`);
          edges.delete(first);
          joins++;
        }
      }
      check.equal(edges.size,mesh===trail?2*(rows.length-1):0,`biome ${id}, missing edge`);
    }
  }
  for(let id=0;id<17;id++){
    const rt=UTraverse.enable(makeRoute(137));
    rt.biome=new BiomePlan({order:()=>[id]},137);
    rt.biomeOffset=0;
    setRoute(rt);
    verify(id,0,null,2);
    verify(id,1,null,8);
    const hole={kind:'hole',i:7,x:-.64,z:8.37,r:1.55,length:2.9};
    verify(id,0,hole,2);
    hole.z=15.3;
    verify(id,0,hole,2);
    verify(id,1,hole,2);
  }
  console.log(`Matched ${joins} trail edges across 17 biomes, near, distant and through hollows.`);
}
vm.runInContext("("+verifyTrail.toString()+")()",ctx);
