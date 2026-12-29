const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ctx = require('./blood-host.cjs').context({check:assert});
for(const f of ['route.js','spatial-trail.js','hollow-shaft.js','spatial-course.js']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),ctx,{filename:f});
}
vm.runInContext(`
  for(let seed=1;seed<=128;seed++){
    for(const level of [0,1,7]){
      setRoute(makeRoute(seed,level));
      for(let z=-16;z<=1024;z+=.75){
        for(const x of [-52,-24,-8,8,24,54]){
          check(uPoint(z+.05,x)[2]-uPoint(z-.05,x)[2]>.01,'terrain rows must never reverse at a bend');
        }
        if((z+16)%2.25===0){
          for(const side of [-1,1]){
            const bank=uTrailBanks(z,side);
            for(let i=1;i<bank.length;i++)check(bank[i][0]>bank[i-1][0],'bank cross-section must not fold over itself');
          }
        }
        const x=5.3,y=.17,slope=slopeX(z),normalX=1/Math.hypot(1,slope);
        const point=uPoint(z,x,y);
        check(Math.abs(point[0]-(center(z)+x*normalX))<1e-8,'unchanged near-tread position');
        check(Math.abs(point[2]-(z-x*slope*normalX))<1e-8,'unchanged near-tread heading');
      }
    }
  }

  // Check allocation, promotion, disposal and scheduling without a GPU.
  globalThis.UMesh=class {constructor(){this.triangles=0;} quad(){this.triangles++;}};
  uTrailChunk=a=>{a.triangles++;};
  uTrailDecorChunk=a=>{a.triangles++;};
  globalThis.uForestChunk=(a,_i,_s,b)=>{a.triangles++;b.triangles++;};
  globalThis.uPropsChunk=a=>{a.triangles++;};
  uTrailDistance=a=>{a.triangles++;};
  globalThis.uForestDistance=a=>{a.triangles++;};
  globalThis.uValleySection=()=>({triangles:1});
  globalThis.VALLEY_SECTION=48;
  for(const mode of ['webgl2','software']){
    const course=Object.create(SpatialCourse.prototype),living=new Set(),draws=[];
    course.device={mode,cam:{eye:[0,0,-5.25]},upload(mesh){mesh.count=mesh.triangles*3;living.add(mesh);return mesh;},
      dispose(mesh){if(mesh)check(living.delete(mesh),'handle released exactly once');},
      draw(mesh,opts){
        check(!opts.reveal,'no fog/reveal mask');
        draws.push(mesh);}};
    course.layer=course.newLayer(makeRoute(1));course.bits=[];
    const current=course.layer;
    course.streamAround(current,0,false,37);
    check(!course.canStart(),'the run waits for visible scenery');
    const staged=current.cells.get(2);
    check(staged&&!current.details.has(2),'surface is staged before details');
    course.drawLayer(current);
    check(!draws.includes(staged),'no partially generated cell may be drawn');
    for(let i=0;i<52;i++)course.streamAround(current,0,false,37);
    check(course.canStart(),'a complete visible corridor enables the run');
    const [ground,detail,far,valley]=mode==='software'?[16,12,37,16]:[21,17,45,19];
    check(current.cells.size===ground,'bounded high-detail terrain');
    check(current.distant.size===far&&current.proxies.size===far,'distant ground and trees share a horizon');
    check(current.details.size===detail,'bounded high detail window');
    const patch=current.details.get(2);
    current.details.delete(2);draws.length=0;
    course.drawLayer(current);
    check(!draws.includes(current.cells.get(3)),'no scenery through a readiness gap');
    current.details.set(2,patch);
    const before=current.details.size;
    course.streamAround(current,0,false,8);
    check(current.details.size===before,'braking does not erase visible detail');
    for(let i=1;i<=3600;i++){
      const z=37*i/60,cell=Math.floor(z/16);
      course.streamAround(current,z,false,i%60<30?37:30);
      for(let j=cell-1;j<=cell+far-2;j++)check(current.distant.has(j),'continuous coarse terrain at 37 m/s');
      check(Math.min(...current.cells.keys())===cell-1,'retire all cells beyond the camera buffer');
      check(course.canStart(z),'high and low LODs stay contiguous at top speed');
      check(current.cells.size<=ground&&current.details.size<=detail&&current.valley.size<=valley&&current.distant.size<=far&&current.proxies.size<=far,'bounded active render maps');
      check(Math.min(...current.distant.keys())===cell-1,'rear LOD disposal');
    }
    const drop={lower:makeRoute(2,1),below:[0,-10,0],velocity:[0,-12,28]};
    const upperHandles=new Set(living);
    for(let i=0;i<35;i++)course.prepareLower(drop);
    const lower=course.lower;
    check(lower.cells.size===ground&&lower.details.size===detail&&lower.distant.size===far&&lower.valley.size===valley,'prewarm near and far catch ramp views');
    course.drawLayer(lower,{background:false,through:1});
    check(draws.includes(lower.cells.get(1))&&!draws.includes(lower.cells.get(2)),'mask downstream lower terrain while above the catch ramp');
    course.enterLower(drop,{z:12,x:1,impact:19},132);
    check([...upperHandles].every(h=>!living.has(h)),'all upper meshes freed on physical landing');
    check(!lower.cells.has(8),'rebuild prewarmed finish area for finite race');
    for(let i=0;i<52;i++)course.streamAround(lower,12,false,37);
    check(lower.cells.has(8),'timed finishing area regenerated');
    course.disposeLayer(lower);
    check(living.size===0,'no orphaned render handles');

    // At 37 m/s with repeated 250 ms frames the old scheduler lost the near
    // surface under the ball on frame 99, before a hollow crossing two cells.
    const stalled=course.layer=course.newLayer(makeRoute(70311));
    for(let i=0;i<24;i++)course.streamAround(stalled,0,false,37);
    for(let frame=1;frame<=120;frame++){
      const z=37*frame*.25,cell=Math.floor(z/16);
      course.streamAround(stalled,z,false,37);
      course.device.cam.eye[2]=z-5.25;
      draws.length=0;course.drawLayer(stalled,{z});
      check(draws.includes(stalled.cells.get(cell+2)),'keep the next 32 metres detailed during sustained frame stalls');
    }
    course.disposeLayer(stalled);check(living.size===0,'no leaked meshes after frame stalls');
  }
  consoleResult='128 seeds; 384 root/lower route samples; 7,200 simulated frames at up to 37 m/s; full terrain corridor and bounded CPU/GPU allocation; lower warm-up and finish recache.';
`,ctx);
console.log(ctx.consoleResult);
