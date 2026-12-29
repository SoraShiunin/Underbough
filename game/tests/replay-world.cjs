// Compare the actual gameplay APIs in isolated JS realms. The archived game
// is an optional test input. It never writes to the filesystem or the browser.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const reference=process.argv[2],out=process.argv[3];
if(!reference)throw Error('Usage: node tests/replay-world.cjs <reference checkout> [trace directory]');
const project=path.resolve(__dirname,'..');
function environment(root){
  const c=vm.createContext({console,atob,btoa});
  if(root===project)require('./blood-host.cjs').install(c);
  for(const name of ['journey-data','route','biomes','weather','spatial-trail','hollow-shaft','journey-road','trail-reading','time-ghost','multi-bots','multi-daily']){
    vm.runInContext(fs.readFileSync(path.join(root,'src',name+'.js'),'utf8'),c,{filename:name+'.js'});
  }
  c.binary=fs.readFileSync(path.join(root,'src',root===project?'underbough.wasm':'physics.wasm'));
  vm.runInContext('const compiled=new WebAssembly.Module(binary);',c);
  return (fn,args)=>{c.values=args;return vm.runInContext('('+fn.toString()+')(...values)',c)};
}
const ref=environment(path.resolve(reference)),now=environment(project);
const points=[[],[]];
let tick=0,worst=0,steps=0;
function compare(a,b,abs=0,label=''){
  if(a===b)return;
  if(typeof a==='number'&&typeof b==='number'){
    if(Number.isNaN(a)&&Number.isNaN(b))return;
    if(Math.abs(a-b)<=abs){worst=Math.max(worst,Math.abs(a-b));return}
  }
  if(a&&b&&typeof a==='object'&&typeof b==='object'){
    const keys=Object.keys(a).sort();
    assert.deepEqual(keys,Object.keys(b).sort(),label);
    for(const k of keys)compare(a[k],b[k],abs,label+'.'+k);
    return;
  }
  assert.fail(label+' '+a+' vs '+b);
}
function ride(id,seed,count){
  const r=setRoute(makeRoute(seed)),book=new BiomeBook(null);
  book.count=17;book.enabled.fill(true);book.hold=id;book.auto=false;
  r.biomeOffset=0;r.biome=new BiomePlan(book,seed);
  UTraverse.enable(r);
  const a=new UEndlessMotion(),keys=[0,1,2,3,5,8,9,10],samples=new Float64Array(count*9);
  const roll=stream(seed^0x55ef);
  a.start_segment(0,0,0,8,0,0);
  let axis=0,gas=-1;
  for(let n=0;n<count;n++){
    if(n%95===0){axis=roll()*2-1;gas=roll()<.1?-1:roll()*.8+.2}
    if(n%391===0)a.event(1);
    if(n%181===0)a.event(3);
    if(n%773===0)a.event(4);
    if(n%1777===0)a.event(5);
    const z=a.get(0),v=a.get(2),curve=(slopeX(z+4)-slopeX(z-4))*.125;
    const steer=typeof UBlood==='undefined'?clamp(axis+(a.get(3)>0?0:clamp(-curve*v*v*.010,-.23,.23)),-1,1):
      UBlood.e.ub_steer(axis,curve,v,a.get(3));
    a.step(1/120,steer,gas);
    const k=n*9;
    for(let i=0;i<8;i++)samples[k+i]=a.get(keys[i]);
    samples[k+8]=a.take_signals();
  }
  a.dispose?.();
  return samples;
}
function compareRide(id,seed,count){
  const args=[id,seed,count],a=ref(ride,args),b=now(ride,args);
  for(let n=0;n<count;n++){
    const k=n*9;
    for(let i=0;i<9;i++){
      const drift=Math.abs(a[k+i]-b[k+i]);
      assert(drift<=(i===8||i===5?0:1e-8),'region '+id+' tick '+n+' channel '+i+' '+a[k+i]+' vs '+b[k+i]);
      worst=Math.max(worst,drift);
    }
    if(n%100===0||n+1===count||a[k+8]){
      for(const [j,arr] of [a,b].entries())points[j].push(JSON.stringify({tick,state:{id,seed,leaves:arr[k+5]},events:[arr[k+8]],continuous:{pose:Array.from(arr.slice(k,k+8))}}));
      tick++;
    }
    steps++;
  }
}
function generation(seed,depth,edition,limit){
  const r=setRoute(makeRoute(seed,depth,limit,edition)),book=new BiomeBook(null);
  book.count=17;book.enabled.fill(true);book.auto=true;
  r.biomeOffset=depth*48;r.biome=new BiomePlan(book,seed);UTraverse.enable(r);
  const {waves,pitch,period,step,gradePhase,weather}=r;
  const samples=[];
  for(const n of [-1,0,1,2,3,4,5,6,9,20,29,1000,65438]){
    const q=UTraverse.section(r,n),part=q&&[q.id,q.seed,q.side,q.z,q.site,q.split,q.secret,q.open,q.jump,q.v];
    samples.push([part,sectionContacts(r,n),rareHollow(r,n),legacySectionContacts(r,n),rainSpell(seed,n)]);
  }
  return {waves,pitch,period,step,gradePhase,weather,samples,order:book.order(seed)};
}
function climate(seed,t,dist){
  return [trailLight(dist,.6),rainSpell(seed,3),trailRain(t,seed),trailWetness(t,seed,.3),
    trailAtmosphere(t,dist,seed),trailAtmosphere(t,dist,seed,true),
    trailAtmosphere(t,dist,seed,false,true),trailAtmosphere(t,dist,seed,false,false,true,77+t/2)];
}
function main(){
  for(let n=0;n<128;n++){
    const args=[Math.imul(n,0x9e3779b1)>>>0,n*7.95,n*31.675];
    compare(ref(climate,args),now(climate,args),0,'sky '+n);
  }

  for(const edition of [1,2,3])for(let n=0;n<64;n++){
    const args=[Math.imul(n,0x9e3779b1)>>>0,n%4,edition,n%3?Infinity:1100];
    compare(ref(generation,args),now(generation,args),0,'generator '+args.join('/'));
  }
  for(let id=0;id<17;id++)compareRide(id,Math.imul(id+1,0x9e3779b1)>>>0,7200);
  if(out)for(let i=0;i<2;i++)fs.writeFileSync(path.join(out,['ride-original','ride-blood'][i]+'.jsonl'),points[i].join('\n')+'\n');
  console.log({editions:3,biomes:17,steps,tick,worst});
}
if(require.main===module)main();
module.exports={ref,now,compare};
