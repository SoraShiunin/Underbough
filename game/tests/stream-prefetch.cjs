'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const name of ['route','biomes','spatial-trail','spatial-landscape','spatial-course']){
  vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',name+'.js'),'utf8'),ctx,{filename:name+'.js'});
}
vm.runInContext(`
  // Use real terrain rows and the Blood route. Count uploads without a GPU.
  globalThis.UMesh=class {
    constructor(){this.triangles=0;this.faces=[];}
    tri(...face){this.triangles++;this.faces.push(face);}
    quad(...face){this.triangles+=2;this.faces.push(face);}
  };
  const live=new Set(),samples=new Map();
  uTrailDecorChunk=globalThis.uForestChunk=globalThis.uPropsChunk=globalThis.uForestDistance=m=>m.triangles++;
  uTrailDistance=(m,i)=>{samples.set(i,(samples.get(i)||0)+1);m.triangles++;};
  const c=Object.create(SpatialCourse.prototype),original=activeRoute;
  let uploads=0;
  c.device={mode:'webgl2',upload(m){uploads++;m.count=m.triangles*3;live.add(m);return m;},
    dispose(m){if(m)check(live.delete(m),'release exactly once');}};
  c.sceneClock=3;
  const route=makeRoute(137);
  route.contacts=[{kind:'hole',i:1,z:24,x:.25,length:2.9,r:1.55}];
  for(const i of [0,1]){
    const cold=c.newLayer(route),staged=c.newLayer(route);
    withRoute(route,()=>c.addSurface(cold,i));
    const before=uploads;
    for(let n=0;n<20&&!staged.nextGround?.ready;n++){
      withRoute(route,()=>c.addSurface(staged,i,false));
      uTrailRow(137+n,null,0,false); // Reuse the scratch buffers from another route.
    }
    withRoute(route,()=>c.addSurface(staged,i,false));
    check(staged.nextGround?.ready&&uploads===before&&!staged.cells.size);
    withRoute(route,()=>c.addSurface(staged,i));
    check.deepEqual(staged.cells.get(i),cold.cells.get(i),'same geometry, floor and shaft range');
    const late=c.newLayer(route);
    withRoute(route,()=>c.addSurface(late,i,false));
    const job=late.nextGround;
    check(job&&!job.ready&&!late.cells.size,'one slice cannot expose unfinished terrain');
    withRoute(route,()=>c.addSurface(late,i));
    check(late.cells.get(i)===job.ready,'finish the original surface on an early crossing');
    c.disposeLayer(late);c.disposeLayer(staged);c.disposeLayer(cold);
  }
  uTrailChunk=m=>m.triangles++;
  uTrailSteps=function*(m){yield;yield;uTrailChunk(m);};
  const l=c.layer=c.newLayer(makeRoute(1));
  const ahead=(z,n)=>{
    for(let i=0;i<n;i++){
      c.prepareAhead(l,z,8/30);
      check.equal(activeRoute,original,'every slice must restore its route');
    }
  };
  for(let i=0;i<32;i++)c.streamAround(l,32,false,8);
  check(c.canStart(32));
  ahead(32,16);
  const [ground,trees]=l.nextFar.ready,[ridge]=l.nextValley.ready;
  const far=l.nextFar.i,vale=l.nextValley.i,near=l.prepared.i;
  check(!l.distant.has(far)&&!l.valley.has(vale)&&!l.details.has(near),'pending meshes stay invisible');
  check.deepEqual(ridge.faces,withRoute(l.route,()=>uValleySection(vale,1,c.device)).faces,'seeded valley row order');
  check(l.nextGround&&!l.nextGround.ready,'surface spread across idle frames');
  ahead(32,2);
  const surface=l.nextGround;
  check(surface.ready&&!l.cells.has(surface.i)&&!live.has(surface.ready));
  c.sceneClock=6;
  c.streamAround(l,48,false,8);
  check(l.cells.get(surface.i)===surface.ready&&!l.nextGround,'promote without regenerating ground');
  check(l.distant.get(far)===ground&&l.proxies.get(far)===trees&&l.valley.get(vale)===ridge);
  check(trees.readyClock===6&&ridge.readyClock===6&&c.canStart(48),'fade starts on promotion');
  ahead(48,6);
  check(l.nextFar&&!l.nextFar.ready&&samples.get(far+1)===1);
  c.streamAround(l,64,false,8);
  check(l.distant.has(far+1)&&samples.get(far+1)===1,'late frame must finish the same mesh');
  l.route.limit=79;
  ahead(64,2);
  check(!l.prepared&&!l.nextFar&&!l.nextValley&&!l.nextGround,'no extra work beyond a finite finish');
  l.route.limit=Infinity;
  ahead(64,16);
  check(l.nextFar.ready&&l.nextValley.ready);
  c.disposeLayer(l);
  check(!l.nextGround,'release pending terrain on descent');
  check.equal(live.size,0,'dispose staged and active handles together');

  // Accelerate through a complete 17-region rotation and brake at 30 Hz.
  // Keep the real Blood rider, route, promotion and retirement logic. Use
  // small stand-ins for mesh contents and retain the four half-bank yields.
  uTrailDistance=globalThis.uBiomeScenery=globalThis.uBiomeDistance=m=>m.triangles++;
  uValleySteps=function*(){for(let j=0;j<4;j++)yield;return new UMesh();};
  for(const [mode,coarse,minimum,boost] of [
    ['webgl2',false,[15,19,43,17],[5,5,8,3]],
    ['webgl2',true,[13,17,39,16],[4,4,6,2]],
    ['software',false,[10,14,35,14],[2,2,4,1]]
  ]){
    c.worldCoarse=coarse;
    c.device.mode=mode;c.device.renderPass=mode==='webgl2';
    const route=makeRoute(137),visited=new Set();
    const book=new BiomeBook({getItem:()=>JSON.stringify({count:17,auto:true})});
    route.biomeOffset=0;route.biome=new BiomePlan(book,137);
    const layer=c.layer=c.newLayer(route),base=UBRender.corridor(c);
    check.deepEqual([base.detail,base.ground,base.far,base.valley],minimum,'v10 reserves remain the floor');
    const [detail,ground,backdrop,valley]=minimum.map((n,i)=>n+boost[i]);
    for(let i=0;i<40&&!layer.last;i++)c.streamAround(layer,0,false,8);
    check(layer.last&&c.canStart(0),'stream reaches a settled trailhead');
    // Five mesh lists each include the current and previous cell. Keep a
    // single staged detail, distant pair and valley plus rear shadow pairs.
    const capacity=detail+ground+2*backdrop+valley+10+4+(c.device.renderPass?2*REAR_CAST_CELLS:0);
    const rider=new UBlood.Rider(),s={z:0,speed:8};
    rider.start_segment(0,0,0,8,0,0);
    const advance=gas=>{
      rider.step(1/30,0,gas);rider.copy(s);
      const {z,speed}=s,previous=layer.last,cell=Math.floor(z/SCENE_CHUNK);
      c.sceneClock+=1/30;uploads=0;
      c.streamAround(layer,z,false,speed);
      if(layer.last&&previous===layer.last)c.prepareAhead(layer,z,speed/30);
      if(uploads>2)check.fail(uploads+' uploads at '+speed.toFixed(1)+' m/s, '+z.toFixed(1)+' m in '+mode+(coarse?' touch':''));
      check(live.size<=capacity,'bounded active and staged meshes');
      visited.add(biomeId(route,z));
      check(c.readyThrough(layer,z)>=cell+minimum[0],'continuous detailed foreground');
      check(layer.cells.has(cell+minimum[1]),'near ground reserve');
      check(c.farThrough(layer,z)>=cell+minimum[2],'continuous distant terrain and trees');
      check(layer.valley.has(Math.floor(z/VALLEY_SECTION)+minimum[3]),'valley reserve');
    };
    for(let i=0;i<540;i++)advance(1);
    check.equal(s.speed,37);
    const frames=Math.ceil(((BIOMES.length-1)*BIOME_SPAN-s.z)/(37/30))+2;
    for(let i=0;i<frames;i++)advance(1);
    check.equal(visited.size,17,'rotate through every biome');
    const cell=Math.floor(s.z/SCENE_CHUNK),section=Math.floor(s.z/VALLEY_SECTION);
    check(c.readyThrough(layer,s.z)>=cell+detail-1&&layer.cells.has(cell+ground-1),'fast near reserve');
    check(c.farThrough(layer,s.z)>=cell+backdrop-1&&layer.valley.has(section+valley-1),'fast backdrop reserve');
    const lead=layer.view.lead;
    check(lead>.9&&lead<=1,'lookahead reaches cruising speed');
    // Keep references through the brake. A rebuilt mesh at the same index
    // could satisfy distance checks while restarting its appearance fade.
    const retained=[];
    for(const group of [layer.cells,layer.details,layer.distant,layer.proxies,layer.valley]){
      const width=group===layer.valley?VALLEY_SECTION:SCENE_CHUNK;
      for(const [i,h] of group)retained.push({group,i,h,clock:h.readyClock,end:(i+1)*width});
    }
    for(let i=0;i<180;i++){
      advance(-1);
      for(const row of retained)if(row.end>s.z){
        check(row.group.get(row.i)===row.h&&row.h.readyClock===row.clock,'braking must preserve forward meshes and fades');
      }
    }
    check(s.speed===8&&layer.view.lead>=0&&layer.view.lead<lead,'braking eases the lead');
    if(!coarse&&mode==='webgl2'){
      // A new biome can be chosen inside the already-prepared foreground.
      // Keep old silhouettes intact even if the player changes their mind.
      for(let i=0;i<420;i++)advance(1);
      const at=Math.floor(s.z/16)+18,old=layer.details.get(at),floor=layer.cells.get(at);
      const current=biomeId(route,at*16+8);
      for(const delta of [1,2]){
        const id=(current+delta)%17;
        check(book.choose(id));route.biome.schedule(s.z,id);
        c.streamAround(layer,s.z,false,s.speed);
        check(layer.biomeRepair&&layer.cells.get(at)===floor&&layer.details.get(at)===old);
      }
      for(let j=0;j<90&&layer.biomeRepair;j++){
        c.streamAround(layer,s.z,false,s.speed);
        if(layer.biomeRepair)check(layer.cells.get(at)===floor&&layer.details.get(at)===old);
      }
      check(!layer.biomeRepair&&!live.has(old)&&!live.has(floor));
      check.equal(layer.details.get(at).readyClock,old.readyClock);
      check.equal(layer.biomeCells.get(at),c.biomeStamp(route,at));
      check.equal(layer.biomeFar.get(at),layer.biomeCells.get(at));
    }
    rider.dispose();
    c.disposeLayer(layer);
    check.equal(live.size,0,'release a long running corridor');
  }
`,ctx);
console.log('Stream prefetch, surface and valley parity, 17-biome speed ramp, braking, biome replacement, upload bounds and disposal passed.');
