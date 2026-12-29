const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of ['route','spatial-trail','spatial-course'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8'),ctx);
vm.runInContext(`
const VALLEY_SECTION=48,c=Object.create(SpatialCourse.prototype),draws=[],freed=[];
c.sceneClock=3;c.device={mode:'software',cam:{eye:[0,0,-5.25]},upload(mesh){return {...mesh,count:mesh.count??9};},dispose(h){if(h)freed.push(h);},draw(h,o){draws.push([h?.id,o]);}};
const biomeField=(route,z)=>route.biome.blend(z);
const title={trailheadArt:true},redwood={biome:{blend:z=>[0,0,0]}};
const next={biome:{blend:z=>z<32?[0,0,0]:[0,1,.25]}};
check.equal(c.biomeStamp(title,1),c.biomeStamp(redwood,1),'reuse identical title placements');
check.notEqual(c.biomeStamp(title,1),c.biomeStamp(next,1),'genuine scenery changes still fade');
check.notEqual(c.biomeStamp({},1),c.biomeStamp(title,1),'the fixed course remains separate');
const layer=c.newLayer(makeRoute(1));c.layer=layer;
const ground={id:'tread',count:9},detail=c.uploadScenery({id:'near'}),old=c.uploadScenery({id:'coarse'}),distant=c.uploadScenery({id:'distant'}),
  ridge=c.uploadScenery({id:'ridge',forestStart:6,count:15}),shade={id:'shadow',count:6};
old.readyClock=1;
layer.cells.set(-1,ground);layer.details.set(-1,detail);layer.distant.set(-1,{id:'coarse-road'});
layer.distant.set(0,{id:'far-road',count:9});layer.proxies.set(-1,old);layer.proxies.set(0,distant);layer.valley.set(0,ridge);layer.groundShadows.set(-1,shade);
const get=(id)=>draws.filter(([v])=>v===id).map(([,o])=>o);
const at=(t)=>{draws.length=0;c.sceneClock=t;c.visualTransition=false;c.drawLayer(layer,{background:true,z:0});};
at(3);
check.equal(get('tread')[0].opacity,undefined);check.equal(get('far-road')[0].opacity,undefined);
check.equal(get('ridge').length,1);check.equal(get('ridge')[0].count,6);
check.equal(get('coarse')[0].opacity,undefined);check.equal(get('near').length,0);
check.equal(get('distant').length,0);check(c.visualTransition);
at(3.24);
check(Math.abs(get('near')[0].coverage-.5)<1e-8);
check(Math.abs(get('coarse')[0].coverage+.5)<1e-8,'opposite coverage during near reveal');
check(get('distant')[0].coverage<0&&get('distant')[0].coverage>-1);
check.equal(get('ridge')[1].from,6);check.equal(get('ridge')[0].opacity,undefined);
check(get('shadow')[0].opacity>0&&get('shadow')[0].opacity<.38);
at(3.42);check(get('coarse')[0].coverage>-.5&&get('coarse')[0].coverage<0,'former tree silhouettes retire gently');
at(3.67);check.equal(get('near')[0].opacity,undefined);check.equal(get('distant')[0].opacity,undefined);
check.equal(get('coarse').length,0);check.equal(get('ridge').length,1);check.equal(get('ridge')[0].from,undefined);check(!c.visualTransition);
at(4.10);check.equal(detail.readyClock,3);check(!c.visualTransition,'no second reveal once mature');
// Approach, turn around and reapproach an already loaded section without
// touching its clock. Both directions must select the same sample weights.
const strength=id=>get(id).length?Math.abs(get(id)[0].coverage??1):0;
for(const [mode,coarse,start,end,horizon] of [
  ['webgl2',false,132,200,616],['webgl2',true,118,176,560],['software',false,86,136,520]
]){
  c.device.mode=mode;c.worldCoarse=coarse;
  const half=(start+end)/2;
  for(const dist of [half,end,start,half]){
    c.device.cam.eye[2]=-8-dist;
    at(4.10);
    const close=1-smooth(start,end,dist);
    check.equal(strength('near'),close);check.equal(strength('coarse'),1-close);
  }
  c.device.cam.eye[2]=8-horizon;at(4.10);
  check.equal(strength('distant'),0,'distant models start invisible');
  c.device.cam.eye[2]+=36;at(4.10);
  check(strength('distant')>0&&strength('distant')<1,'soft approach beyond the old skyline');
  check.equal(strength('far-road'),strength('distant'),'coarse terrain and trees share a fade');
}
const plant={id:'plants',count:39,understory:21,understoryZ:0};
c.device.cam.eye[2]=-56;draws.length=0;c.drawDetail(plant,{offset:layer.offset});
check.equal(get('plants').length,2);check.equal(get('plants')[0].count,21);
check.equal(get('plants')[1].from,21);
check(get('plants')[1].coverage>0&&get('plants')[1].coverage<1);
// A fresh ride uses the clocks of its prepared cells immediately, even
// without a reusable menu scene. Later uploads keep their normal fade.
for(const h of [detail,old,distant,ridge])h.readyClock=c.sceneClock;
c.settleScenery();
for(const h of [detail,old,distant,ridge])check.equal(c.appearance(h,.6),1);
check.equal(c.appearance(c.uploadScenery({count:9}),.48),0);
c.invalidateChunk(layer,-1);check(!layer.details.has(-1)&&!layer.cells.has(-1));check(freed.includes(detail));
c.disposeLayer(layer);check(freed.includes(old)&&freed.includes(distant)&&freed.includes(ridge));
// A fast ride must not erase a sunward tree at the 16 m cell boundary.
const rear=c.layer=c.newLayer(makeRoute(2)),crowns=[];
c.device.mode='webgl2';c.device.renderPass={};
for(let i=-1;i<=4;i++){
  rear.cells.set(i,{id:'floor'+i,count:9});
  rear.details.set(i,{id:'tree'+i,count:12});
}
rear.crowns.set(-1,crowns);
const tree=rear.details.get(-1),floor=rear.cells.get(-1);
c.trimCells(rear,16,0,15,false,true);
check(!rear.cells.has(-1)&&!rear.details.has(-1)&&!freed.includes(tree));
check.equal(rear.rearCasters.get(-1).coverage,1);
c.trimCells(rear,64,3,18,false,true);
check.equal(rear.rearCasters.size,4);check.equal(crowns.shadowWeight,.5);
draws.length=0;c.drawLayer(rear,{z:64});
for(const id of ['tree-1','floor-1']){
  check.equal(get(id).length,1);check(get(id)[0].casterOnly);check.equal(get(id)[0].coverage,.5);
}
c.trimCells(rear,72,3,18,false,false);
check(crowns.shadowWeight>0&&crowns.shadowWeight<.5,'fade even between streaming updates');
c.trimCells(rear,80,4,19,false,true);
check.equal(rear.rearCasters.size,4);check(!rear.crowns.has(-1));
check(freed.includes(tree)&&freed.includes(floor));
c.disposeLayer(rear);check.equal(rear.rearCasters.size,0);
check.equal(freed.filter(h=>h===tree).length,1);
// A bare trunk still casts into the fallback projection. Release buffers
// immediately, but retain the trunk description until the taper ends.
const fallback=c.layer=c.newLayer(makeRoute(3)),trunk={count:9},bank={count:3},wood=[];
wood.wood=[[[0,0,0],[0,2,0],.4,.2]];
c.device.mode='software';c.device.renderPass=null;
fallback.cells.set(-1,bank);
fallback.prepared={i:-1,ready:{detail:trunk,crowns:wood}};
c.prepareDetail(fallback,-1,true);
c.trimCells(fallback,16,0,14,false,true);
check(freed.includes(bank)&&freed.includes(trunk)&&fallback.crowns.get(-1)===wood);
check.equal(fallback.rearCasters.get(-1).detail,null);
c.trimCells(fallback,64,3,17,false,true);
check.equal(wood.shadowWeight,.5);
c.trimCells(fallback,80,4,18,false,true);
check(!fallback.crowns.size&&!fallback.rearCasters.size);
c.disposeLayer(fallback);
check.equal(freed.filter(h=>h===trunk).length,1);
`,ctx);
console.log('Scenery reveal, distance coverage, foliage ranges, contact shadows and rear caster retirement passed.');
