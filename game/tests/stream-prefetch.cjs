'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const name of ['route','biomes','spatial-trail','spatial-landscape','spatial-course']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx,{filename:name+'.js'});
}
vm.runInContext(`
  // Use real valley rows and the Blood route. Count uploads without a GPU.
  globalThis.UMesh=class {
    constructor(){this.triangles=0;this.faces=[];}
    tri(...face){this.triangles++;this.faces.push(face);}
  };
  const live=new Set(),samples=new Map();
  uTrailChunk=uTrailDecorChunk=globalThis.uForestChunk=globalThis.uPropsChunk=globalThis.uForestDistance=m=>m.triangles++;
  uTrailDistance=(m,i)=>{samples.set(i,(samples.get(i)||0)+1);m.triangles++;};
  const c=Object.create(SpatialCourse.prototype),original=activeRoute;
  let uploads=0;
  c.device={mode:'webgl2',upload(m){uploads++;m.count=m.triangles*3;live.add(m);return m;},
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
  const far=l.nextFar.i,vale=l.nextValley.i,near=l.prepared.i;
  check(!l.distant.has(far)&&!l.valley.has(vale)&&!l.details.has(near),'pending meshes stay invisible');
  check.deepEqual(ridge.faces,withRoute(l.route,()=>uValleySection(vale,1,c.device)).faces,'seeded valley row order');
  c.sceneClock=6;
  c.streamAround(l,48,false,37);
  check(l.distant.get(far)===ground&&l.proxies.get(far)===trees&&l.valley.get(vale)===ridge);
  check(trees.readyClock===6&&ridge.readyClock===6&&c.canStart(48),'fade starts on promotion');
  ahead(48,6);
  check(l.nextFar&&!l.nextFar.ready&&samples.get(far+1)===1);
  c.streamAround(l,64,false,37);
  check(l.distant.has(far+1)&&samples.get(far+1)===1,'late frame must finish the same mesh');
  l.route.limit=79;
  ahead(64,2);
  check(!l.prepared&&!l.nextFar&&!l.nextValley,'no extra work beyond a finite finish');
  l.route.limit=Infinity;
  ahead(64,16);
  check(l.nextFar.ready&&l.nextValley.ready);
  c.disposeLayer(l);
  check.equal(live.size,0,'dispose staged and active handles together');

  // Replay a complete 17-region rotation at 37 m/s and 30 Hz. Keep the
  // real Blood route, promotion and retirement logic. Use small stand-ins
  // for mesh contents and keep the valley's four half-bank yields.
  uTrailDistance=globalThis.uBiomeScenery=globalThis.uBiomeDistance=m=>m.triangles++;
  uValleySteps=function*(){for(let j=0;j<4;j++)yield;return new UMesh();};
  for(const [mode,coarse,detail,ground,backdrop,valley] of [
    ['webgl2',false,15,19,43,17],
    ['webgl2',true,13,17,39,16],
    ['software',false,10,14,35,14]
  ]){
    c.worldCoarse=coarse;
    c.device.mode=mode;c.device.renderPass=mode==='webgl2';
    const route=makeRoute(137),visited=new Set();
    const book=new BiomeBook({getItem:()=>JSON.stringify({count:17,auto:true})});
    route.biomeOffset=0;route.biome=new BiomePlan(book,137);
    const layer=c.layer=c.newLayer(route);
    for(let i=0;i<40&&!layer.last;i++)c.streamAround(layer,0,false,37);
    check(layer.last&&c.canStart(0),'stream reaches a settled trailhead');
    // Five mesh lists each include the current and previous cell. Keep a
    // single staged detail, distant pair and valley plus rear shadow pairs.
    const capacity=detail+ground+2*backdrop+valley+10+4+(c.device.renderPass?2*REAR_CAST_CELLS:0);
    const travel=37/30,frames=Math.ceil((BIOMES.length-1)*BIOME_SPAN/travel);
    for(let step=1;step<=frames;step++){
      const z=step*travel,previous=layer.last,cell=Math.floor(z/SCENE_CHUNK);
      c.sceneClock+=1/30;uploads=0;
      c.streamAround(layer,z,false,37);
      if(layer.last&&previous===layer.last)c.prepareAhead(layer,z,travel);
      check(uploads<=2,'no upload burst at a cell boundary');
      check(live.size<=capacity,'bounded active and staged meshes');
      if(layer.last!==previous||!layer.last||step===frames){
        visited.add(biomeId(route,z));
        check(c.readyThrough(layer,z)>=cell+detail,'continuous detailed foreground');
        check(layer.cells.has(cell+ground),'near ground reserve');
        check(c.farThrough(layer,z)>=cell+backdrop,'continuous distant terrain and trees');
        check(layer.valley.has(Math.floor(z/VALLEY_SECTION)+valley),'valley reserve');
      }
    }
    check.equal(visited.size,17,'rotate through every biome');
    c.disposeLayer(layer);
    check.equal(live.size,0,'release a long running corridor');
  }
`,ctx);
console.log('Stream prefetch, valley parity, 17-biome lookahead, upload bounds and disposal passed.');
