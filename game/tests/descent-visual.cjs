const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=name=>fs.readFileSync(require('node:path').join(__dirname,'../src',name+'.js'),'utf8');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of ['route','spatial-renderer','spatial-trail','hollow-shaft','spatial-course'])vm.runInContext(source(f),ctx);
vm.runInContext(`
const norm=v=>{const d=Math.hypot(...v);return v.map(x=>x/d);};
const dot=(a,b)=>a.reduce((r,x,i)=>r+x*b[i],0),sub=(a,b)=>a.map((x,i)=>x-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const max={cameraStep:0,handoffEye:0,handoffAim:0,screenX:0,screenY:0,triangles:0},checks={drops:0,contactHits:0,lowerShadows:0};
for(let i=1;i<=128;i++)for(const aspect of [390/844,16/9]){
  const seed=Math.imul(i,0x3784cab1)>>>0,r=setRoute(makeRoute(seed,i%3,Infinity,i%3+1));
  const mouth=Array.from({length:6},(_,n)=>sectionContacts(r,n)).flat().find(o=>o.kind==='hole');
  const speed=[8,17,29,37][i%4],steer=i%2?-1:1,accel=(i%3)-1;
  const entryX=mouth.x+mouth.r*((i%5)-2)*.13;
  const entryZ=mouth.z-mouth.length*.97*Math.sqrt(1-((entryX-mouth.x)/(mouth.r*.97))**2);
  const lip={x:entryX,z:entryZ};
  const course=Object.create(SpatialCourse.prototype);
  course.layer=course.newLayer(r,[12,-13,28]);course.bits=[];
  const drop=shaftDrop(mouth,{rot:0,vx:steer*1.1,speed},lip,course.layer.offset,r);
  course.lower=course.newLayer(drop.lower,drop.below);
  drop.camera=course.outsidePose(course.layer,entryZ-.05,entryX,0,aspect,false,entryX*.65,Math.atan(slopeX(entryZ+2.7)),0);
  let frame=drop.camera,hitAge=0,land;
  for(let step=0;step<240;step++){
    land=stepShaft(drop,1/120,steer,accel);
    const shot=course.dropPose(drop,aspect);
    if(step===70)check.deepEqual(course.dropPose(drop,aspect).eye,shot.eye,'a paused redraw must not move the fall camera');
    const delta=Math.hypot(...sub(shot.eye,frame.eye));
    if(delta>max.cameraStep){max.cameraStep=delta;max.stepDetail=[i,aspect,step,drop.age,drop.bounces,land?1:0,...sub(shot.eye,frame.eye),...shot.eye,...drop.position];}
    const view=norm(sub(shot.target,shot.eye)),right=norm(cross([0,1,0],view)),up=cross(view,right),ray=sub(shot.ball,shot.eye);
    const forward=dot(view,ray),field=Math.tan(shot.fov/2);
    const screenX=Math.abs(dot(right,ray)/forward/field/aspect),screenY=Math.abs(dot(up,ray)/forward/field);
    if(drop.age>.20){
      check(forward>0,'ball stays in the camera frustum');
      max.screenX=Math.max(max.screenX,screenX);max.screenY=Math.max(max.screenY,screenY);
    }
    if(drop.wallHit&&drop.wallHit.age!==hitAge){
      check(drop.wallHit.speed>2.6);checks.contactHits++;
      course.shaftContactBits(drop);const count=course.bits.length;
      course.shaftContactBits(drop);check.equal(course.bits.length,count,'each impact spawns one chip burst');
      check(count>0&&count<=64);hitAge=drop.wallHit.age;
    }
    if(land){
      const road=course.outsidePose(course.lower,land.z,land.x,0,aspect,false,land.x*.65,0,0);
      max.handoffEye=Math.max(max.handoffEye,Math.hypot(...sub(shot.eye,road.eye)));
      max.handoffAim=Math.max(max.handoffAim,Math.hypot(...sub(shot.target,road.target)));
      check(Math.hypot(...sub(shot.eye,road.eye))<1e-8,'the closeout uses the same camera as the real lower trial');
      // Exercise the caller as well as the landing helper. An extra patch
      // can look correct on its own and still double the lighting pass.
      const noop=()=>{},draws=[],weather={rain:0,light:1,opening:1,clouds:0};
      const s={...land,hop:0,rot:0,speed};
      Object.assign(course,{clock:0,ball:{},effects:{shadow:'shadow'},prepareLower:noop,drawLayer:noop,
        drawBits:noop,shaftContactBits:noop,updateCamera:noop,streamAround:noop,drawBasins:noop,
        device:{begin:noop,end:noop,draw(h,opts){draws.push({h,opts});}}});
      const frameFor=(lit,fall,menu,visible=true)=>{
        course.device.renderPass=lit?{}:null;
        course.flight=visible?null:{course,showBall:false,station:s.z,pose:road};
        draws.length=0;
        course.draw(null,aspect*720,720,s,0,menu,fall,null,0,weather);
        const patches=draws.filter(d=>d.opts.shadow);
        const balls=draws.filter(d=>d.h===course.ball);
        check.equal(patches.length,Number(!lit&&visible),'one fallback only when no light map exists');
        check.equal(balls.length,Number(visible));
        if(visible)check.equal(balls[0].opts.sphere,BALL_RADIUS);
        if(fall&&!lit){
          check(patches[0].h==='shadow'&&patches[0].opts.opacity>.74);
          checks.lowerShadows++;
        }
      };
      for(const lit of [true,false])frameFor(lit,drop,false);
      if(i===1){
        course.layer=course.lower;course.lower=null;
        withRoute(course.layer.route,()=>{
          for(const lit of [true,false]){
            frameFor(lit,null,false);frameFor(lit,null,true);frameFor(lit,null,false,false);
          }
        });
      }
      break;
    }
    frame=shot;
  }
  check(land,'fall still lands');
  checks.drops++;
  if(aspect>1){
    const mesh=new UMesh(),start=Math.floor(mouth.z/16)-1,end=start+2;
    for(let n=start;n<=end;n++){
      const rows=uTrailIntervals(n,mouth);
      for(let j=1;j<rows.length;j++)uTrailHollow(mesh,mouth,rows[j-1],rows[j]);
    }
    check(mesh.vertices.every(Number.isFinite),'rim and deeper shaft have finite joined geometry');
    check(mesh.max[1]-mesh.min[1]>5,'physical timber neck is open and deep');
    const material=new Set(mesh.vertices.filter((n,i)=>i%12===11));
    check(material.has(33)&&material.has(41),'longitudinal wood and deep wall material');
    max.triangles=Math.max(max.triangles,mesh.triangles);
  }
}
report={max,checks};
check(max.screenX<1.10&&max.screenY<1.10,'the player is framed throughout the fall, including portrait');
check(max.cameraStep<.65,'no abrupt camera teleport during the fall: '+max.cameraStep+' '+max.stepDetail);
check(checks.contactHits>=150);
`,ctx);
console.log('Real simulated shaft drops, portrait/desktop camera, geometry, physically triggered chips and catch-ramp shadows:',ctx.report);
