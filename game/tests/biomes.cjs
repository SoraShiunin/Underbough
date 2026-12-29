const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of ['route','biomes','weather','spatial-trail','spatial-renderer','spatial-landscape'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8'),ctx);
vm.runInContext(`
const memory=(raw=null)=>({raw,getItem(k){if(k===BIOME_EXPANSION_KEY)return null;check.equal(k,BIOME_KEY);return this.raw;},setItem(k,v){check.equal(k,BIOME_KEY);this.raw=v;}});
const storage=memory(null);let b=new BiomeBook(storage),plan=new BiomePlan(b,8081);
check.equal(b.count,1);b.save();check.equal(storage.raw,null);check(!b.toggle(0),'at least one unlocked biome remains enabled');check(!b.toggle(2));check(!b.choose(3));
check.equal(plan.credit(0,999),null);
check.equal(b.meter[0],999);check.equal(plan.credit(999,998),null);
check.equal(plan.credit(999,1000),1);check.equal(b.count,2);check.equal(plan.id(1001),0);
const firstSwitch=plan.epochs.at(-1).start;
check(firstSwitch>=1000+BIOME_PREFETCH&&firstSwitch<1000+BIOME_PREFETCH+48);
check.equal(plan.id(firstSwitch-.01),0);check.equal(plan.id(firstSwitch),1);
check.equal(plan.credit(firstSwitch,firstSwitch+999),null);check.equal(plan.credit(firstSwitch+999,firstSwitch+1000),2);
let previous=plan.epochs.at(-1).start;
check.equal(plan.id(previous-.01),1,'frontier continues through its own post-unlock preload');
for(let i=2;i<10;i++){
  const next=plan.credit(previous,previous+1000);
  check.equal(next,i+1);previous=plan.epochs.at(-1).start;plan.trim(previous);
  check(plan.epochs.length<=3,'only current/future recipes stay in memory');
}
check.equal(b.count,11);check.equal(b.meter[9],1000);
const copy=new BiomeBook(storage);
check.deepEqual(copy.meter,b.meter);check.deepEqual(copy.enabled,b.enabled);
const different=new BiomePlan(copy,441),again=new BiomePlan(copy,441),fresh=new BiomePlan(copy,551);
const scan=p=>Array.from({length:11},(_,n)=>p.id((n+.5)*BIOME_SPAN));
check.deepEqual(scan(different),scan(again));check.notDeepEqual(scan(different),scan(fresh));
check.equal(new Set(scan(different)).size,11);
const legacy=new BiomeBook(memory(JSON.stringify({version:0,seed:3999,time:99})));check.equal(legacy.count,1);
const corrupt=new BiomeBook(memory('!{'));check.equal(corrupt.count,1);
copy.automatic(false,2);check.equal(new BiomePlan(copy,42).id(100000),2);
copy.choose(4);check.equal(new BiomePlan(copy,42).id(100000),4);
copy.toggle(4);check.notEqual(new BiomePlan(copy,42).id(100000),4);
const frontier=new BiomeBook(memory(JSON.stringify({count:2,meter:[1000,998],enabled:[true,true],auto:false,hold:1})));
check(frontier.toggle(1));check.equal(frontier.forward(1,8),null);check.equal(frontier.count,2);check.equal(frontier.meter[1],998);
check(frontier.toggle(1));check.equal(frontier.forward(1,2),2,'pinned travel still unlocks without auto shifting');
check.equal(new BiomePlan(frontier,77).id(2000),0,'manual hold retained after an unlock');
// A blocked store must not stall each physics slice. Unlocks and lifecycle
// saves still try immediately, including the final few metres of a ride.
{
  let blocked=true,reads=0,writes=0;
  const slots=new Map(),store={
    getItem(k){reads++;return slots.get(k)??null},
    setItem(k,v){writes++;if(blocked)throw Error('quota');slots.set(k,v)}
  };
  const rider=new BiomeBook(store);
  rider.forward(0,15);
  const attempts=reads;
  for(let i=0;i<59;i++)rider.forward(0,.25);
  check.equal(reads,attempts);check.equal(writes,1);
  rider.forward(0,.25);check.equal(writes,2);
  blocked=false;rider.forward(0,.25);rider.save();
  check.equal(new BiomeBook(store).meter[0],30.25);
  blocked=true;rider.forward(0,969);
  blocked=false;check.equal(rider.forward(0,.75),1);
  check.equal(new BiomeBook(store).count,2,'unlock bypasses retry distance');
  const meter=Array(17).fill(1000);meter[16]=999;
  slots.set(BIOME_COASTAL_KEY,JSON.stringify({count:17,meter}));
  const last=new BiomeBook(store);
  blocked=true;last.forward(16,1);
  blocked=false;last.forward(16,15);
  check.equal(new BiomeBook(store).meter[16],1000,'failed final save retries');
  const saved=writes;
  for(let i=0;i<50;i++)last.forward(16,16);
  last.save();check.equal(writes,saved,'a completed book generates no further writes');
}
// Two open games share only persistent progress, not the live terrain plan.
const shared=memory(),advanced=new BiomeBook(shared),stale=new BiomeBook(shared);
advanced.forward(0,1000);advanced.forward(1,317.25);advanced.automatic(false,1);advanced.toggle(0);
const checkpoint=shared.raw;
stale.forward(0,15);
check.equal(shared.raw,checkpoint,'a 15 m autosave must not erase a newer unlock, pin or disable');
check.equal(stale.count,1,'merging a save must not mutate this live course');
const other=new BiomeBook(shared);
advanced.forward(1,333);other.forward(1,120);
const resumed=new BiomeBook(shared);
check.equal(resumed.meter[1],650.25,'same-biome distance never regresses or double-counts the two tabs');
resumed.toggle(0);other.automatic(true);
check.deepEqual(new BiomeBook(shared).enabled.slice(0,2),[true,true],'auto does not clobber toggles');
resumed.toggle(1);
check.equal(new BiomeBook(shared).auto,true,'toggle does not clobber auto mode');
const pinned=memory(JSON.stringify({count:3})),freshBook=new BiomeBook(pinned),old=new BiomeBook(pinned);
freshBook.choose(2);freshBook.toggle(1);old.choose(1);
check.equal(new BiomeBook(pinned).hold,2,'a stale pin to a disabled biome must not unpin another biome');
freshBook.automatic(true);old.automatic(false,1);
check.equal(new BiomeBook(pinned).auto,true,'an invalid stale pin must not switch off automatic travel');
old.choose(0);
check.equal(new BiomeBook(pinned).hold,0,'a newer valid pin still wins');
check.equal(new BiomeBook(pinned).enabled[1],false,'pinning does not silently re-enable a disabled biome');
function routeFor(seed,id){
  const book=new BiomeBook(memory(JSON.stringify({count:11,hold:id,auto:false})));
  const r=makeRoute(seed);r.biome=new BiomePlan(book,seed);r.biomeOffset=0;return r;
}
const sample=r=>withRoute(r,()=>Array.from({length:18},(_,i)=>[center(200+i*13),altitude(200+i*13),terrainFloor(200+i*13,-37),uValleyRidge(200+i*13,130,r.seed)]));
const a=sample(routeFor(70311,2)),d=sample(routeFor(70311,3)),e=sample(routeFor(7273,2));
check.deepEqual(a,sample(routeFor(70311,2)));check.notDeepEqual(a,d);check.notDeepEqual(a,e);
const red=sample(routeFor(70311,0));check.deepEqual(red,sample(makeRoute(70311)),'Redwood default matches the original profile');
let worst=0;
const choice=new BiomeBook(storage),r=makeRoute(29);r.biome=new BiomePlan(choice,29);r.biomeOffset=0;
withRoute(r,()=>{
  for(let i=1;i<11;i++){
    const q=i*BIOME_SPAN;
    for(let j=-38;j<=38;j++){
      const z=q+j,dx=center(z+.01)-center(z-.01),dy=altitude(z+.01)-altitude(z-.01);
      worst=Math.max(worst,Math.abs(dx),Math.abs(dy));
      check(Math.abs(dx)<.1&&Math.abs(dy)<.04,'smooth joins, no step at an ecology boundary');
    }
    const a=trailAtmosphere(0,700,1),c=biomeAtmosphere(trailAtmosphere(0,700,1),r,q+.5*BIOME_SPAN);
    check(c.rain===a.rain,'distinct sound bed does not retime rain');if(r.biome.id(q+.5*BIOME_SPAN))check(c.biomeSound?.length===4);
  }
});
check(worst>0);
`,ctx);
console.log('11-biome chain, exact 999→1,000 m, new-run persistence, corrupt saves, toggles, deterministic recipes, seeded shape, smooth joins and quiet climate palette verified.');
