const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const test=require('node:test');

const root=path.join(__dirname,'..');
const engine=new WebAssembly.Module(fs.readFileSync(path.join(root,'src/underbough.wasm')));
const ctx=require('./blood-host.cjs').context({check:assert,engine});
for(const name of ['route.js','multi-bots.js'])
  vm.runInContext(fs.readFileSync(path.join(root,'src',name),'utf8'),ctx,{filename:name});
const exec=s=>vm.runInContext('(()=>{'+s+'})()',ctx);

test('independent racers ignore the player, keep stable identity and stop when paused',()=>exec(
  'const cfg={count:3,physicsModule:engine};'+
  'const a=new MultiBotRace(70311,true,cfg),b=new MultiBotRace(70311,true,cfg);'+
  'check(a.riders.every(r=>typeof r.actual?.step==="function"));'+
  'const player=new Proxy({},{get(){throw Error("bot read the human");}});'+
  'const atStart=a.step(0,0,player);'+
  'check.equal(new Set(atStart.map(o=>o.id)).size,3);'+
  'check(atStart.every(o=>o.z===0&&o.time===0&&o.depth===0&&!o.finished));'+
  'for(let i=0;i<600;i++){a.step(1/60,i*40,{x:-3,speed:37,depth:2,routeZ:900});b.step(1/120,i*-20,player);b.step(1/120,Infinity,player);}'+
  'const aa=a.step(0,-200,player);check.deepEqual(aa,b.step(0,10000,player));'+
  'check.deepEqual(aa,a.step(NaN,10000,player));check.deepEqual(aa,a.step(-1,0,player));'+
  'check(aa.every((o,i)=>o.id===atStart[i].id&&o.name===atStart[i].name&&o.color===atStart[i].color));'+
  'check(new Set(aa.map(o=>o.distance)).size===3);'+
  'aa[0].x=800;aa.reverse();check.notEqual(a.step(0)[0].x,800);'
));

test('native offline racers respect physics limits, route identity, timed and endless endpoints',()=>exec(
  'const old=setRoute(makeRoute(99));'+
  'const a=new MultiBotRace(415719,true,{physicsModule:engine}),b=new MultiBotRace(415719,false,{count:3});'+
  'let tops=0,previous=0;'+
  'for(let i=0;i<95*30;i++){const ra=a.step(1/30,19000,{x:741}),rb=b.step(1/30,0,{depth:12});'+
  'check.equal(activeRoute,old);tops=Math.max(tops,...ra.map(x=>x.speed),...rb.map(x=>x.speed));'+
  'check(rb[0].distance>=previous);previous=rb[0].distance;}'+
  'const finish=a.step(0),endless=b.step(0);'+
  'check(tops<=37&&tops>29);check(finish.every(o=>o.finished&&o.distance===ROUTE_END&&o.z===ROUTE_END&&o.time>30&&o.time<55&&o.speed===0));'+
  'check(endless.every(o=>!o.finished&&o.distance>2200&&Math.abs(o.x)<=4.65001));'+
  'check.deepEqual(finish,a.step(5));check(new Set(finish.map(o=>o.time)).size===3);'+
  'const short=new MultiBotRace(123,true,{count:1,finishDistance:10,physicsModule:engine});'+
  'const [done]=short.step(1);check.equal(done.distance,10);check.equal(done.time,0.8564899563789368);check(done.finished);'+
  'const fresh=new MultiBotRace(123,true,{count:1,finishDistance:10});'+
  'check.deepEqual(fresh.step(1)[0],done);fresh.dispose();short.dispose();a.dispose();b.dispose();'
));

test('difficulty changes actual finish paces without boosting over human limits',()=>exec(
  'const mean=a=>a.reduce((s,n)=>s+n.time,0)/a.length;'+
  'const solve=(seed,difficulty)=>{const a=new MultiBotRace(seed,true,{count:5,difficulty,physicsModule:engine});'+
  'let snap;for(let i=0;i<60;i++){snap=a.step(1);if(snap.every(o=>o.finished))break;}'+
  'check(snap.every(o=>o.finished));return mean(snap);};'+
  'for(const seed of [311,83374,19340,8474,65535]){const e=solve(seed,"easy"),s=solve(seed,"standard"),h=solve(seed,"hard");check(e>s&&s>h&&h>=1100/37);}'
));

test('genuine steering clears scanned hollow apertures across all editions without a path shift',()=>{
  const result=exec(
    'let hazards=0,jumps=0;'+
    'for(const edition of [1,2,3])for(let n=1;n<=12;n++){'+
    'const routeSeed=Math.imul(n,0x9e3779b1)>>>0;'+
    'const race=new MultiBotRace(routeSeed,true,{edition,physicsModule:engine,difficulty:n%2?"hard":"standard"});'+
    'const trace=makeRoute(routeSeed,0,ROUTE_END,edition);'+
    'const seen=new Set(),moved=new Set(),initial=race.step(0);let old=initial;'+
    'for(let frame=0;frame<55*120;frame++){'+
    'const now=race.step(1/120);if(now.every(o=>o.finished))break;'+
    'for(let i=0;i<now.length;i++){const a=old[i],b=now[i];if(b.finished)continue;'+
    'check(Math.abs(b.x)<=4.65001&&b.distance>=a.distance&&b.speed<=37);'+
    'if(Math.abs(b.x-initial[i].x)>.7)moved.add(b.id);'+
    'if(a.hop===0&&b.hop>0)jumps++;'+
    'refreshContacts(trace,a.z);'+
    'for(const o of trace.contacts){if(o.kind!=="hole"||a.z>o.z+4||b.z<o.z-4)continue;'+
    'seen.add(b.id+":"+o.i);'+
    'check(hollowContact(o,a.z,a.x,b.z,b.x)===null,"clipped aperture "+edition+"/"+routeSeed+"/"+b.id+" @ "+o.z);}}old=now;}'+
    'hazards+=seen.size;check(moved.size>=2);}'+
    'check(hazards>=300&&jumps>30);return {hazards,jumps};'
  );
  console.log('Verified physical paths around '+result.hazards+' swept hollow approaches and '+result.jumps+' real branch jumps.');
});
