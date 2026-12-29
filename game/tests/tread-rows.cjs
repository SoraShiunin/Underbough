/* A row cache may skip repeated work, but not move a single terrain vertex. */
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=require('./blood-host.cjs').context({check:assert,console});
for(const f of ['route.js','biomes.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f),'utf8'),ctx,{filename:f});
vm.runInContext(`
const storage=id=>({getItem:()=>JSON.stringify({count:17,auto:false,hold:id}),setItem(){}});
const literal=(z,x,h)=>{
  const slope=slopeX(z),normalX=1/Math.sqrt(1+slope*slope);
  const a=Math.abs(x),v=a<=6?x:Math.sign(x)*(6+2*(1-Math.exp((6-a)/2)));
  return [center(z)+v*normalX+(x-v),altitude(z)+h,z-v*slope*normalX];
};
let calls=0;
function points(z){
  const curve=(slopeX(z+4)-slopeX(z-4))*.125;
  for(const hop of [0,.5]){
    const state={z,speed:32.7,hop};
    check.equal(routeSteering(state,.25),UBlood.e.ub_steer(.25,curve,state.speed,hop),'exact steering at '+z);
  }
  for(const x of [-55,-5.3,-1.28,0,1.52,6,6.01,17.4,87]){
    const h=x*.12;
    check.deepEqual(uPoint(z,x,h),literal(z,x,h));
    calls++;
  }
}
for(const seed of [0,70311,0xfffffffe,743,12]){
  const r=setRoute(makeRoute(seed)),lower=makeRoute(seed+1,1);
  points(7.5);
  for(let id=0;id<17;id++){
    const plan=r.biome=new BiomePlan(new BiomeBook(storage(id)),seed);
    r.biomeOffset=0;points(7.5);
    for(const z of [-24,-1.5,0,.01,8,8.00001,24,128.2,90.01,200,239.87,240,240.1,276,512,1344,16444444.8])points(z);
    points(240);plan.book.hold=(id+1)%17;plan.schedule(0);points(240); // Same object; revision changed
    r.biomeOffset=48;points(240);points(192);
    withRoute(lower,()=>points(240));points(240);
    plan.book.hold=(id+2)%17;plan.schedule(480);points(0);plan.trim(1650);points(0);
    points(7.5);
  }
}
const original=center;let n=0;
center=z=>{n++;return original(z);};
for(let i=0;i<10000;i++)uPoint(10+i%6,(i%35)*.43,0);
check(n<=18);check.equal(treadRows.length,64);
console.log(calls+' exact cross-sections and steering checks passed across 17 biomes. 10k calls on six rows needed '+n+' center samples in 64 fixed slots.');
`,ctx);
