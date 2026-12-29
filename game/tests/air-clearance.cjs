// Run the actual ambient emitters and camera culling without opening a browser.
// Check the nearest vertex, not the emitter origin, even in a rotated Freecam.
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),ctx=require('./blood-host.cjs').context({check:assert,console,performance,AbortController});
const files=fs.readFileSync(path.join(root,'build.py'),'utf8').match(/MODULES = \(([\s\S]*?)\)/)[1];
for(const name of Array.from(files.matchAll(/"([^"]+\.js)"/g),m=>m[1])){
  if(!['images.js','main.js','sound.js'].includes(name))
    vm.runInContext(fs.readFileSync(path.join(root,'src',name),'utf8'),ctx,{filename:name});
}
vm.runInContext(`
let samples=0,nearest=Infinity,visible=0,culled=0,fading=0;
for(let id=0;id<17;id++)for(const mode of ['webgl2','software']){
  const route=makeRoute(137),offset=[14,-7,11];
  route.biomeOffset=0;
  route.biome=new BiomePlan(new BiomeBook({getItem:()=>JSON.stringify({count:17,auto:false,hold:id})}),137);
  setRoute(route);
  const weather=uWorldClimate(biomeAtmosphere(trailAtmosphere(14,112,137),route,112),route,112,14);
  check.equal(weather.world.id,id);
  const passes=[0,0,0],draw=UDevice.prototype.draw;
  let view,submitted,alpha;
  const device=Object.assign(Object.create(UDevice.prototype),{
    mode,gl:null,handles:new Set(),stats:{},
    draw(h,opts){
      // Check the field independently of its fade flag so a missing flag fails.
      if(h!==course.worldMeshes.get('air'+id+'.0')&&h!==course.worldMeshes.get('air'+id+'.1')
        &&h!==course.worldMeshes.get('glow'+id+'.'+Number(mode==='software')))return;
      check(!weather.reduced,'no drifting particles with motion reduced');
      check(opts.airFade>=4);
      submitted=false;alpha=opts.opacity;
      draw.call(this,h,opts);
      if(!submitted)culled++;
    },
    _submit(h,t,z,inView){
      const {f,eye,fy}=this.cam,m=t.m,data=h.data;
      check(inView&&t.noCaster&&t.alpha>0&&t.alpha<=alpha);
      if(t.alpha<alpha)fading++;
      submitted=true;visible++;passes[view]++;
      for(let i=0;i<data.length;i+=12){
        const x=data[i],y=data[i+1],z=data[i+2];
        let depth=0;
        for(let k=0;k<3;k++)depth+=f[k]*(m[k]*x+m[3+k]*y+m[6+k]*z+t.offset[k]-eye[k]);
        const d=depth/Math.max(1,fy*.48);
        check(d>=4,'air crossed lens in biome '+id+' / '+mode+' / view '+view);
        nearest=Math.min(nearest,d);samples++;
      }
    }
  });
  const course={layer:{route,offset},clock:0,device,worldMeshes:new Map()};
  // Forward ride, sideways flight and a narrow lens looking back uphill.
  for(let n=0;n<36;n++){
    const z=79+n*1.7,s={x:0,z,speed:8};
    course.clock=9.7+n*.18;
    weather.night=n%2;
    const at=(dz,x,y)=>move3(uPoint(z+dz,x,y),offset);
    const views=[[at(-5.25,0,2.1),at(3,0,.7),1.02],[at(0,-11,2),at(0,2,2),1.16],[at(0,0,2),at(-18,0,2),.42]];
    for(view=0;view<views.length;view++){
      const [eye,target,fov]=views[view];
      course.flight=view?{eye}:null;
      device.cam=uAtmosphereSky.camera(1280,720,{eye,target,fov});
      uWorldAmbient(course,s,weather);
    }
  }
  check(passes.every(n=>n>0),'visible drift in every view for biome '+id+' / '+mode+' / '+passes);
  weather.reduced=true;
  uWorldAmbient(course,{z:112,x:0,speed:8},weather);
}
check(fading>0&&culled>0);
console.log({biomes:17,visible,culled,fading,vertices:samples,minZoomAdjustedDepth:nearest.toFixed(2)});
`,ctx);
