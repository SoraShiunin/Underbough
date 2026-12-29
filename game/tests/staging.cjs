// Run after build-multi.py --sites. Exercise exactly the inline scripts the
// offline worker receives, including the production Blood module.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const html=fs.readFileSync(path.resolve(__dirname,'../dist/client/underbough.bin'),'utf8');
const scripts=Array.from(html.matchAll(/<script data-ub-stage>([\s\S]*?)<\/script>/g),m=>m[1]);
const data=html.match(/const UNDERBOUGH_WASM='([^']+)'/)[1];
const parts=JSON.parse(html.match(/globalThis\.UNDERBOUGH_PASSAGE=([^\n]+?);<\/script>/)[1]);
const env={UNDERBOUGH_WASM:data,UNDERBOUGH_PASSAGE:parts,atob};
const output=[],delayed=[];
const worker=vm.createContext({...env,postMessage:(v,t)=>output.push(structuredClone(v,{transfer:t})),
  setTimeout:f=>delayed.push(f)});
const bundle=new vm.Script(scripts.join('\n;\n'));
bundle.runInContext(worker);
vm.runInContext('UStage.serve()',worker);
const page=vm.createContext({...env,assert,dispatch(data){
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
  const route=UTraverse.enable(makeRoute(137));
  route.biomeOffset=0;
  route.biome=new BiomePlan({order:()=>[13]},137);
  const c=Object.create(SpatialCourse.prototype),pending=[];
  c.sceneClock=3;c.worldCoarse=true;
  const live=new Set();
  c.device={mode:'webgl2',textures:{garden:true},renderPass:true,
    attach(h){assert(!live.has(h));live.add(h)},dispose(h){assert(live.delete(h))}};
  const l=c.layer=c.newLayer(route);
  l.detailFront=13;l.last='ready';
  const w={postMessage(a){pending.push(a)},terminate(){}};
  const stage=c.staging=new UStage(c,w);
  stage.ahead(l,0);
  assert.equal(pending.length,2);
  const first=dispatch(pending.shift());
  w.onmessage({data:first});
  c.prepareDetail(l,14,false);c.prepareDetail(l,14,false);
  assert.equal(live.size,1);assert(!l.details.has(14));
  assert.equal(l.prepared.ready,first.result);
  c.prepareDetail(l,14,true);
  assert.equal(l.details.get(14),first.result.detail);
  const late=dispatch(pending.shift());
  route.biome.rev++;
  stage.ahead(l,0);
  w.onmessage({data:late});
  assert.equal(stage.take(l,'detail',15),null);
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
`,page);
assert.equal(delayed.length,1);
delayed.shift()();
assert(!delayed.length&&!output.length);
console.log('All 17 title recipes, worker transfer, deferred promotion, stale jobs and interrupted ramp passed.');
