const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = (file) => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
const ctx = require('./blood-host.cjs').context({check:assert,console});
for(const name of ['route.js','spatial-renderer.js','spatial-trail.js']) vm.runInContext(src(name),ctx,{filename:name});
vm.runInContext(`
let mouths=0,seams=0,clipped=0,mostTriangles=0;
const contains=(mesh,p)=>{
  const v=mesh.vertices;
  for(let i=0;i<v.length;i+=12) if((v[i]-p[0])**2+(v[i+1]-p[1])**2+(v[i+2]-p[2])**2<1e-14)return true;
  return false;
};
for(const edition of [1,2,3])for(let n=1;n<=24;n++)for(const depth of [0,1]){
  const seed=Math.imul(n,0x9e3779b1)>>>0,r=setRoute(makeRoute(seed,depth,Infinity,edition));
  for(const section of [0,1,5,8,11])for(const hole of sectionContacts(r,section).filter(o=>o.kind==='hole')){
    mouths++;
    const length=hole.length??2.9;
    for(let i=0;i<=40;i++)for(const side of [-1,1]){
      const z=hole.z+(i/20-1)*length;
      const half=hole.r*Math.sqrt(Math.max(0,1-((z-hole.z)/length)**2));
      const shoulder=Math.max(0,uTrailEdge(z,side)-side*hole.x);
      const width=side*uTrailLipOffset(hole,z,side),x=hole.x+side*width;
      check(width>=Math.min(half,shoulder)-.00001,'tread cannot cover the nominal playable opening');
      check(width<=shoulder+.000001,'lip cannot reverse over the trail shoulder');
      if(half>shoulder+.0001)clipped++;
      const top=uTreadHeight(z,x),bev=uMouthSurface(hole,z,side,x,0);
      check(top-bev>=0&&top-bev<=.221,'shallow lip bevel cannot visually sink the lane');
      check.equal(uMouthSurface(hole,z,side,x,.6),top,'bevel rejoins the existing trail');
      const p=uMouthVertex(hole,z,side,x,0);
      check(p.every(Number.isFinite)&&p[6]>=0,'finite, outward rim normal');
    }
    const idx=Math.floor(hole.z/U_TRAIL_CELL),rows=uTrailIntervals(idx,hole);
    check(rows.every((z,i)=>!i||z>rows[i-1]),'rim mesh rows are ordered and distinct');
    const k=rows.findIndex(z=>z>hole.z-.75),z0=rows[k],z1=rows[k+1];
    if(k<=0||z1>hole.z+length)continue;
    const tread=new UMesh(),shaft=new UMesh(),bits=new UMesh();
    uTrailTop(tread,z0,z1,hole);uTrailHollow(shaft,hole,z0,z1);uMouthFragments(bits,hole,idx);
    for(const z of [z0,z1])for(const side of [-1,1]){
      const x=hole.x+uTrailLipOffset(hole,z,side),p=uPoint(z,x,uMouthSurface(hole,z,side,x,0));
      check(contains(tread,p)&&contains(shaft,p),'tread and shaft share their actual outer rim vertex');
      seams++;
    }
    check(bits.vertices.every(Number.isFinite),'local splinters and chips have valid geometry');
    mostTriangles=Math.max(mostTriangles,bits.triangles);
  }
}
check(mouths>330&&seams>1000&&clipped>0);
check(mostTriangles>=40&&mostTriangles<=400,'budget for local rim splinters and chips is bounded');
console.log(mouths+' openings across 3 editions; '+seams+' exact 3D seam matches; '+clipped+' outer edge limits; '+mostTriangles+' max loose rim-detail triangles.');
`,ctx);
