const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const ctx=require('./blood-host.cjs').context({});
vm.runInContext(fs.readFileSync(path.join(__dirname,'../src/spatial-renderer.js'),'utf8'),ctx);
const {groveMask,shadeAt,size}=ctx.uCanopyShade;
const cam={eye:[0,2,0],f:[0,0,1],sun:[-.46,.80,.36],inside:0};
const crown=[5,14,24,0,5,3,4], [x,y,z]=crown;
cam.grove={offset:[0,0,0],crowns:new Map([[1,[crown]]])};
const mask=groveMask(cam,null);
assert.equal(mask.data.length,size*size);
const px=x-cam.sun[0]/cam.sun[1]*y,pz=z-cam.sun[2]/cam.sun[1]*y;
assert.ok(shadeAt(mask,px,pz)<.7,'shadow is below the lobe along the sun vector');
assert.equal(shadeAt(mask,px-13,pz+7),1,'canopy gap remains bright');
assert.equal(shadeAt(mask,mask.x-.01,pz),1,'outside tile is unshadowed');
assert.equal(groveMask(cam,mask),mask,'stable tile is reused');
assert.equal(groveMask({...cam,inside:.81},mask),null,'no outdoor canopy pass deep in the hollow');
const lower={...cam,eye:[0,-30,0],grove:{offset:[0,-32,0],crowns:cam.grove.crowns}};
const lm=groveMask(lower,mask);
assert.notEqual(lm,mask,'a lower route cannot retain the previous canopy');
assert.ok(shadeAt(lm,x-cam.sun[0]/cam.sun[1]*(y-32),z-cam.sun[2]/cam.sun[1]*(y-32))<.7);
console.log('Sun-direction projection, actual canopy gaps, edge fade, bounded storage and hollow handoff pass.');
// Adjacent texels have independent values. Their half-way point must blend,
// not jump between two lighting cells as seen from a low chase camera.
const grid=new Uint8Array(size*size).fill(255),tile={x:0,z:0,data:grid};
const cell=96/size,start=40, row=48, x1=(start+.5)*cell, y1=(row+.5)*cell;
grid[start+row*size]=0;
assert.equal(shadeAt(tile,x1,y1),0);
assert.ok(Math.abs(shadeAt(tile,x1+cell*.5,y1)-.5)<.00001);
assert.ok(Math.abs(shadeAt(tile,x1+cell*.499,y1)-shadeAt(tile,x1+cell*.501,y1))<.003);

// A real trunk casts into the trail channel but not the upper-canopy channel.
// World projection is stable across a tile shift; rain/inside remain renderer controls.
const casters=[];casters.wood=[[[0,0,20],[0,17,20],1.6,.7]];
const timberCam={...cam,grove:{offset:[0,0,0],crowns:new Map([[1,casters]])}};
const timber=groveMask(timberCam,null);
const tx=-cam.sun[0]/cam.sun[1]*8.5,tz=20-cam.sun[2]/cam.sun[1]*8.5;
assert.ok(shadeAt(timber,tx,tz,true)<.40,'trunk leaves a directional, grounded shadow');
assert.equal(shadeAt(timber,tx,tz),1,'upper leaves do not self-shadow from this bole');
assert.equal(shadeAt(timber,tx+8,tz+8,true),1,'clear far from the trunk projection');
const lit=groveMask(timberCam,timber,true);
assert.notEqual(lit,timber,'a restored light pass must not reuse a fallback trunk mask');
assert.equal(shadeAt(lit,tx,tz,true),1,'the depth map already draws the trunk');
assert.equal(groveMask({...cam,grove:{crowns:new Map()}},lit,true),null,'skip empty canopy tiles');
assert.equal(timber.packed.length,size*size*4,'one bounded two-channel tile, no extra texture unit');
for(let i=0;i<timber.ground.length;i++)assert.ok(timber.ground[i]<=timber.data[i]);

// Cross a 12 m storage boundary at the midpoint of the canopy fade. Moving
// the camera by a fraction of a millimetre must not switch a whole shadow.
const reeds=[[35.5,12,25,0,5,3,4],[0,9,12,0,4,3,3]];
reeds.wood=[[[0,0,12],[0,9,12],1.6,.7]];
const marshCam={...cam,sun:[-.4,.8,.2],weather:{world:{a:5,b:5}},
  grove:{offset:[0,0,0],crowns:new Map([[0,reeds]])}};
const move=(x,last)=>groveMask({...marshCam,eye:[x,0,0]},last);
const before=move(5.9999,null),after=move(6.0001,before);
assert.equal(after.x-before.x,12);
const edge=shadeAt(before,41.5,22);
assert.ok(edge>.7&&edge<.8);
assert.ok(Math.abs(edge-shadeAt(after,41.5,22))<.0001);
const walk=move(5.9,after),shift=move(5.8,walk);
assert.equal(shift,walk,'movement inside the window only changes the fade');
assert.ok(Math.abs(shift.focus[0]+shift.x-5.8)<1e-8);
const waterA=move(2.4999,shift),waterB=move(2.5001,waterA);
assert.equal(waterB.floodTile[0]-waterA.floodTile[0],5);
assert.ok(Math.abs(waterB.floodTile[0]+waterB.focus[2]-2.5001)<1e-8);
const wetIndex=4*(Math.floor((12-waterB.floodTile[1])*3.2)*size+Math.floor(-waterB.floodTile[0]*3.2));
const wetSignal=m=>m.packed[wetIndex+2]+255-m.packed[wetIndex+3];
const full=wetSignal(waterB);
// A second view can borrow the same Blood scratch tile while the first
// is paused. Only the projected shadows should move with the sun on return.
groveMask(timberCam,null,true);
const resumed=groveMask({...marshCam,eye:[2.5001,0,0],sun:[-.38,.8,.21]},waterB);
assert.notEqual(resumed,waterB);
for(let i=2;i<waterB.packed.length;i+=4){
  assert.equal(resumed.packed[i],waterB.packed[i]);
  assert.equal(resumed.packed[i+1],waterB.packed[i+1]);
}
assert.notDeepEqual(resumed.data,waterB.data);
reeds.shadowWeight=.5;marshCam.grove.shadeRevision=1;
const taper=move(2.5001,waterB);
assert.ok(wetSignal(taper)>0&&wetSignal(taper)<full);
assert.ok(shadeAt(taper,4.5,9.75)>shadeAt(waterB,4.5,9.75));
assert.ok(shadeAt(taper,0,12,true)>shadeAt(waterB,0,12,true));

// Descending through a former height-snap boundary leaves the texel phase
// unchanged. Small sun movements pivot locally even far below the origin.
const deep={...cam,weather:{world:{a:0,b:0}},grove:{offset:[0,-6000,0],crowns:cam.grove.crowns}};
const upper=groveMask({...deep,eye:[0,-6005.999,0]},null,true);
const below=groveMask({...deep,eye:[0,-6006.001,0]},upper,true);
assert.equal(upper,below);
const orbit=groveMask({...deep,eye:[0,-6006.001,0],sun:[-.4601,.80,.36]},below,true);
assert.notEqual(orbit,below,'update even within the old rounded sun interval');
const projected=m=>shadeAt(m,x-(y-6000)*m.sx+3.4,z-(y-6000)*m.sz);
assert.ok(Math.abs(projected(orbit)-projected(below))<.01);
console.log('Continuous canopy and reflection fades, rear taper and deep shadow projection pass.');
