'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const name of ['route','spatial-trail','spatial-landscape','spatial-course']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx,{filename:name+'.js'});
}
vm.runInContext(`
  // Use real valley rows and the Blood route. Count uploads without a GPU.
  globalThis.UMesh=class {
    constructor(){this.triangles=0;this.faces=[];}
    tri(...face){this.triangles++;this.faces.push(face);}
  };
  const live=new Set(),samples=new Map();
  globalThis.uDesertId=()=>false;
  uTrailChunk=uTrailDecorChunk=globalThis.uForestChunk=globalThis.uPropsChunk=globalThis.uForestDistance=m=>m.triangles++;
  uTrailDistance=(m,i)=>{samples.set(i,(samples.get(i)||0)+1);m.triangles++;};
  const c=Object.create(SpatialCourse.prototype),original=activeRoute;
  c.device={mode:'webgl2',upload(m){m.count=m.triangles*3;live.add(m);return m;},
    dispose(m){if(m)check(live.delete(m),'release exactly once');}};
  c.sceneClock=3;
  const l=c.layer=c.newLayer(makeRoute(1));
  const ahead=(z,n)=>{
    for(let i=0;i<n;i++){
      c.prepareAhead(l,z,1.2);
      check.equal(activeRoute,original,'every slice must restore its route');
    }
  };
  for(let i=0;i<32;i++)c.streamAround(l,32,false,37);
  check(c.canStart(32));
  ahead(32,16);
  const [ground,trees]=l.nextFar.ready,[ridge]=l.nextValley.ready;
  check(!l.distant.has(36)&&!l.valley.has(14)&&!l.details.has(13),'pending meshes stay invisible');
  check.deepEqual(ridge.faces,withRoute(l.route,()=>uValleySection(14,1,c.device)).faces,'seeded valley row order');
  c.sceneClock=6;
  c.streamAround(l,48,false,37);
  check(l.distant.get(36)===ground&&l.proxies.get(36)===trees&&l.valley.get(14)===ridge);
  check(trees.readyClock===6&&ridge.readyClock===6&&c.canStart(48),'fade starts on promotion');
  ahead(48,6);
  check(l.nextFar&&!l.nextFar.ready&&samples.get(37)===1);
  c.streamAround(l,64,false,37);
  check(l.distant.has(37)&&samples.get(37)===1,'late frame must finish the same mesh');
  l.route.limit=79;
  ahead(64,2);
  check(!l.prepared&&!l.nextFar&&!l.nextValley,'no extra work beyond a finite finish');
  l.route.limit=Infinity;
  ahead(64,16);
  check(l.nextFar.ready&&l.nextValley.ready);
  c.disposeLayer(l);
  check.equal(live.size,0,'dispose staged and active handles together');
`,ctx);
console.log('Stream prefetch, route isolation, valley parity, promotion and disposal passed.');
