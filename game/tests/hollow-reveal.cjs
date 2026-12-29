const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=name=>fs.readFileSync(require('node:path').join(__dirname,'../src',name+'.js'),'utf8');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of ['route','spatial-trail','hollow-shaft','spatial-course'])vm.runInContext(source(f),ctx);
vm.runInContext(`
let centreScreened=0,crownScreened=0,clear=0,counts=0,affected=0;
// An approximate top-plane sightline complements the matched browser test.
// A real slope/shape may allow another visible sliver, so these counts always
// refer to sightline samples, not literal rendered pixels.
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
  drop.camera=course.outsidePose(course.layer,entryZ-.45,entryX,0,aspect,false,entryX*.65,Math.atan(slopeX(entryZ+2.7)),0);
  let land,blocked=false;
  for(let step=0;step<240;step++){
    land=stepShaft(drop,1/120,steer,accel);
    const shot=course.dropPose(drop,aspect);
    if(drop.age>.20&&drop.age<.52){
      const floor=drop.center[1]-BALL_RADIUS;
      for(const lift of [0,.40]){
        const ty=shot.ball[1]+lift,ey=shot.eye[1];
        if(!(ty<floor&&ey>floor))continue;
        const t=(ey-floor)/(ey-ty);
        const point=mix3(shot.eye,shot.ball,t), dx=point[0]-drop.center[0],dz=point[2]-drop.center[2];
        const radius=Math.hypot((dx*drop.c-dz*drop.n)/(drop.shortAxis*.99),(dx*drop.n+dz*drop.c)/(drop.longAxis*.99));
        if(radius>1){if(lift){crownScreened++;blocked=true;}else centreScreened++;}
        else clear++;
        counts++;
      }
    }
    if(land)break;
  }
  if(blocked)affected++;
}
report={centreScreened,crownScreened,clear,counts,affected};
check(counts>8000,'sample a broad mix of portrait/landscape positions just above the physical mouth');
check(crownScreened<48&&affected<20,'the v21 camera lost the crown through 90 samples of 40 descents');
`,ctx);
console.log(ctx.report);
