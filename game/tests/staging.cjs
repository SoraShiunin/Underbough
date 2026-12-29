// Run after build-multi.py --sites. Exercise exactly the inline scripts the
// offline worker receives, including the production Blood module.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.resolve(__dirname,'../dist/client/underbough.bin'),'utf8');
const scripts=Array.from(html.matchAll(/<script data-ub-stage>([\s\S]*?)<\/script>/g),m=>m[1]);
const data=html.match(/const UNDERBOUGH_WASM='([^']+)'/)[1];
const env={UNDERBOUGH_WASM:data,atob};
const output=[],delayed=[];
const worker=vm.createContext({...env,postMessage:(v,t)=>output.push(structuredClone(v,{transfer:t})),
  setTimeout:f=>delayed.push(f)});
const bundle=new vm.Script(scripts.join('\n;\n'));
bundle.runInContext(worker);
vm.runInContext('UStage.serve()',worker);
const page=vm.createContext({...env,assert,finish(data){
  worker.onmessage({data:structuredClone(data)});
  while(delayed.length)delayed.shift()();
  return output.shift();
},dispatch(data){
  worker.onmessage({data:structuredClone(data)});
  return output.shift();
}});
bundle.runInContext(page);
vm.runInContext(`
  for(let id=0;id<17;id++){
    const r=UTraverse.enable(makeRoute(137));
    r.menuOrder=[id];r.biomeOffset=0;
    const book={order:()=>[id]};
    if(id)r.biome=new BiomePlan(book,r.seed);
    const before=UTraverse.section(r,1);
    r.biome=new BiomePlan(book,r.seed);
    assert(UTraverse.reuseTrailhead(r));
    assert.equal(UTraverse.section(r,1),before);
    r.biome=new BiomePlan({order:()=>[(id+1)%17]},r.seed);
    assert(!UTraverse.reuseTrailhead(r));
    assert.notEqual(UTraverse.section(r,1),before);
  }
  // The second unlock adds an epoch and removes an old one. A look-up
  // between those operations must not force another landmark rebuild.
  for(const interleave of [false,true]){
    const r=UTraverse.enable(makeRoute(137));
    r.biomeOffset=0;
    const plan=r.biome=new BiomePlan({order:(_,id=0)=>[id]},r.seed);
    const first=plan.schedule(1000,1);
    const old=UTraverse.section(r,4),middle=UTraverse.section(r,10),future=UTraverse.section(r,15);
    plan.schedule(first+1000,2);
    if(interleave)assert.equal(UTraverse.section(r,10),middle);
    plan.trim(first+1000);
    assert.equal(plan.epochs[0].start,first);
    assert.equal(UTraverse.section(r,10),middle,'retain the unchanged section across trim');
    assert.notEqual(UTraverse.section(r,4),old,'discard samples from the removed epoch');
    assert.notEqual(UTraverse.section(r,15),future,'discard samples beyond the next seam');
    plan.epochs[0]={...plan.epochs[0]};
    const refreshed=UTraverse.section(r,10);
    assert.notEqual(refreshed,middle,'unverified origin forces a fresh layout');
    plan.schedule(first+2000,3);plan.schedule(first+3000,4);
    assert.notEqual(UTraverse.section(r,10),refreshed,'skipped revisions force a fresh layout');
  }
  const route=UTraverse.enable(makeRoute(137));
  route.biomeOffset=0;
  route.biome=new BiomePlan({order:()=>[13]},137);
  const c=Object.create(SpatialCourse.prototype),pending=[];
  c.sceneClock=3;c.worldCoarse=true;
  const live=new Set();
  c.device={mode:'webgl2',textures:{garden:true},renderPass:true,
    attach(h){assert(!live.has(h));live.add(h)},dispose(h){assert(live.delete(h))}};
  const l=c.layer=c.newLayer(route);
  l.detailFront=13;l.groundFront=17;l.farFront=39;l.valleyFront=16;l.last='ready';
  l.cells.set(14,{}); // The next detail already has a surface.
  const w={postMessage(a){pending.push(a)},terminate(){}};
  const stage=c.staging=new UStage(c,w);
  c.prepareAhead(l,0,8/30);
  assert.equal(pending.length,2);
  assert(l.nextFar&&!l.prepared&&stage.jobs.has(14),'spend the request frame on other work');
  const first=dispatch(pending.shift());
  w.onmessage({data:first});
  c.prepareAhead(l,0,8/30);
  assert.equal(l.prepared.ready,first.result,'consume a ready result immediately');
  c.prepareDetail(l,14,false);c.prepareDetail(l,14,false);
  assert.equal(live.size,1);assert(!l.details.has(14));
  assert.equal(l.prepared.ready,first.result);
  c.prepareDetail(l,14,true);
  assert.equal(l.details.get(14),first.result.detail);
  l.cells.delete(14);
  assert(stage.pendingDetail(l,15)&&stage.pendingDetail(l,15));
  assert(!stage.pendingDetail(l,15),'a stalled worker cannot keep deferring local generation');
  const late=dispatch(pending.shift());
  route.biome.rev++;
  stage.ahead(l,0);
  w.onmessage({data:late});
  assert.equal(stage.take(l,'detail',15),null);
  // Replace an already lit surface, foliage, distant banks and sites
  // together. The old handles remain valid while the worker is busy.
  const edited=c.newLayer(route);
  edited.view={siteAhead:580};
  const former={};
  live.add(former);edited.cells.set(14,former);
  for(const [map,i] of [[edited.details,14],[edited.distant,23],[edited.proxies,23],[edited.valley,9]]){
    const h={readyClock:2};live.add(h);map.set(i,h);
  }
  route.biome.rev++;
  assert.equal(c.prepareBiomeRevision(edited,0),false);
  assert(stage.pendingRepair(edited,0));assert(!stage.pendingRepair(edited,97));
  assert.equal(edited.cells.get(14),former);
  // A habitat and the bank under its feet must change on the same
  // frame. Keep the old roots in place until the worker has returned.
  const planted=Object.assign([],{stamp:'prior'});
  edited.arrangements=new Map([[14,planted]]);
  edited.artRevision=route.biome.rev-1;
  edited.view.modelEnd=0;edited.view.modelScale=1;
  c.device.cam={eye:[0,0,224]};
  UWild.draw(c,edited);
  assert.equal(edited.arrangements.get(14),planted);
  assert.equal(edited.artRevision,route.biome.rev-1);
  const revision=pending.pop();
  assert.equal(revision.kind,'repair');
  w.onmessage({data:finish(revision)});
  assert.equal(c.prepareBiomeRevision(edited,3),false);
  assert(!live.has(former));assert.equal(edited.biomeRepair,null);
  assert(edited.cells.get(14).data.length>0);
  assert.equal(edited.details.get(14).readyClock,2);
  assert.equal(edited.biomeFar.get(23),c.biomeStamp(route,23));
  assert.equal(edited.biomeVale.get(9),c.biomeStamp(route,9,VALLEY_SECTION));
  assert.equal(stage.repairs.size,0);
  UWild.draw(c,edited);
  assert.equal(edited.artRevision,route.biome.rev);
  assert.equal(edited.arrangements.get(14).outgoing,planted);
  assert.equal(edited.arrangements.get(14).changed,c.sceneClock);
  c.disposeLayer(edited);
  assert.equal(live.size,1);
  const drop={upper:route,lower:UTraverse.enable(makeRoute(12,1)),mouth:{i:9}};
  drop.lower.biome=route.biome;drop.lower.biomeOffset=192;
  stage.prepareRamp(drop);
  assert(stage.hasRamp(route,9));
  assert.equal(dispatch(pending.at(-1)),undefined);
  assert.equal(stage.takeRamp(drop),null);
  assert.equal(pending.at(-1).kind,'discard');
  dispatch(pending.at(-1));
  c.disposeLayer(l);
  assert.equal(live.size,0);assert.equal(stage.jobs.size,0);
  const count=pending.length;
  c.device.lost=true;stage.prepareRamp(drop);
  assert.equal(pending.length,count,'no ramp work while the context is lost');
  c.device.lost=false;c.device.renderPass=null;stage.prepareRamp(drop);
  assert.equal(pending.length,count);assert.equal(c.staging,null,'retire worker on fallback');
`,page);
assert.equal(delayed.length,1);
delayed.shift()();
assert(!delayed.length&&!output.length);
console.log('All 17 title recipes, worker transfer, deferred promotion, atomic biome swaps, stale jobs and interrupted ramp passed.');
