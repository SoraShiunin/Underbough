// Exercise the rain pass against actual course triangles, without a ride or save.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),ctx=require('./blood-host.cjs').context({check:assert,console,performance,AbortController});
const files=fs.readFileSync(path.join(root,'build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1];
for(const name of [...Array.from(files.matchAll(/"([^"]+\.js)"/g),m=>m[1])]){
  if(!['images.js','main.js','sound.js'].includes(name))
    vm.runInContext(fs.readFileSync(path.join(root,'src',name),'utf8'),ctx,{filename:name});
}
vm.runInContext(`
// Cross an eight-triangle group boundary. Only the ninth face is the
// highest floor. The higher decorative triangle must never close a shaft.
for(const stride of [6,12]){
  const data=new Float32Array(30*stride);
  for(let i=0;i<10;i++){
    data.set([0,i,0],3*i*stride);
    data.set([2,i,0],(3*i+1)*stride);
    data.set([0,i,2],(3*i+2)*stride);
  }
  const index=stride===6?Uint16Array.from({length:30},(_,i)=>i):null;
  const terrain={data,index,floorCount:27,shade:stride===6};
  const layer={cells:new Map([[0,terrain]])};
  check.equal(uFloorHeight(layer,.5,.5),8);
  check.equal(uFloorHeight(layer,1,1),8);
  check.equal(uFloorHeight(layer,1.5,1.5),-Infinity);
}
let samples=0,peak=0,wetBiomes=0;
for(let id=0;id<17;id++){
  const route=makeRoute(137);
  route.biomeOffset=0;
  route.biome=new BiomePlan(new BiomeBook({getItem:()=>JSON.stringify({count:17,auto:false,hold:id})}),137);
  setRoute(route);
  const p=uWorldClimate(biomeAtmosphere(trailAtmosphere(182,22,137),route,22),route,22,182);
  check.equal(p.world.id,id);
  const layer={route,offset:[11,-7,8],cells:new Map()};
  const packed=id%2===0;
  const device=Object.assign(Object.create(UDevice.prototype),{
    mode:packed?'webgl2':'software',handles:new Set(),stats:{},gl:packed?{}:null,
    renderPass:packed?Object.assign(Object.create(UBRenderPass.prototype),{pan:true}):null,
    cam:{right:[1,0,0],up:[0,1,0],f:[0,0,1],fy:1.75,fx:.91},
    draw(h,opts){check(!this.batch);this.batch={h,...opts}}
  });
  const course={layer,device,clock:0,worldCoarse:id===8,emitBit(){}};
  // Contact on a damp or coastal path must never stamp a bright expanding ring.
  const marks=new UTrailFX(course);
  for(let n=0;n<12;n++)
    marks.update(route,{z:18+n*.65,x:0,speed:8,vx:0,hop:0},false,n/30,p,1/30);
  marks.draw({draw(){},mode:device.mode},25.15,.4,null);
  check(!marks.meshes.has('ring'));
  const frame=wet=>{device.batch=null;UHabitatFX.rain(course,p,wet);return device.batch};
  check(!frame(0)&&!layer.rain);
  if(!p.rain){check(!frame(p.rain)&&!layer.rain);continue}
  wetBiomes++;
  for(let n=0;n<4;n++){
    const mesh=new UMesh();uTrailChunk(mesh,n);
    layer.cells.set(n,device.upload(mesh));
  }
  const cap=device.handles.size;
  let previous;
  for(let j=0;j<20;j++){
    const eye=device.cam.eye=move3(uPoint(16+j*.85,.6,2.1),layer.offset);
    course.clock=j/30;
    const batch=frame(p.rain);check(batch,'rain visible');
    const {h,count}=batch,stride=h.shade?6:12,a=h.data;
    check(h.streaming&&!h.index&&!h.groups&&h.transmission);
    check(count%6===0&&count<=112*6);
    check.equal(device.handles.size,cap+1);
    if(previous)check.equal(previous,h);
    previous=h;
    for(let i=0;i<count*stride;i+=stride*6){
      const end=i+3*stride;
      check(a[i+1]>a[end+1]&&a[i+1]-a[end+1]<.145);
      check(a[i+2]>2.7&&a[end+2]>2.7);
      check.equal(a[i+stride-3],0);check.equal(a[end+stride-3],0);
      check(a[i+stride*2-3]>0&&a[i+stride*2-3]<=1);
      const floor=uFloorHeight(layer,a[end]+eye[0]-11,a[end+2]+eye[2]-8);
      check(a[end+1]+eye[1]+7>floor,'rain tip below terrain in '+id);
      samples++;
    }
    peak=Math.max(peak,count/6);
  }
  const still=previous.data.slice();
  check.deepEqual(frame(p.rain).h.data,still,'frozen sky holds rain still');
  if(id===0){
    // At fixed time, a camera move shifts relative coordinates, never the
    // rain itself. Then advance the weather for 10 ms with the camera still.
    const positions=batch=>{
      const points=[],a=batch.h.data,eye=device.cam.eye;
      for(let at=0;at<batch.count*6;at+=36)
        points.push([a[at+6]+eye[0],a[at+7]+eye[1],a[at+8]+eye[2]]);
      return points;
    };
    const before=positions(device.batch);
    device.cam.eye[1]+=.15;device.cam.eye[2]+=.35;
    const shifted=positions(frame(p.rain));
    check(before.filter(([x,y,z])=>shifted.some(([u,v,w])=>
      Math.hypot(u-x,v-y,w-z)<.00001)).length>before.length*.7,'the field follows the landscape');
    course.clock+=.01;
    const after=positions(frame(p.rain));
    check(shifted.filter(([x,y,z])=>after.some(([u,v,w])=>
      Math.hypot(u-x,w-z)<.025&&y-v>.06&&y-v<.105)).length>shifted.length*.7,'drops descend independently');
  }
  course.reducedMotion=true;
  check(!frame(p.rain)&&!layer.rain&&previous.disposed);
  check.equal(device.handles.size,cap);
}
check(samples>0&&wetBiomes>0&&wetBiomes<17);
console.log({samples,peak,wetBiomes});
`,ctx);
