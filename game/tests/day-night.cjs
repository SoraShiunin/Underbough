const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const ctx=require('./blood-host.cjs').context({check:assert});
for(const f of ['route','weather','spatial-renderer'])vm.runInContext(fs.readFileSync(path.join(__dirname,'../src',f+'.js'),'utf8'),ctx);
vm.runInContext(`
const seed=70311,clock=t=>trailAtmosphere(t,185,seed);
check.equal(clock(0).period,'Daylight');
check.equal(clock(77).period,'Dusk');
check.equal(clock(121).period,'Night');
check.equal(clock(182).period,'Dawn');
check.equal(clock(238).period,'Daylight');
check.deepEqual(clock(0).horizon,clock(SKY_CYCLE).horizon);
check(clock(77).horizon[0]>clock(77).horizon[2]*2);
check(clock(182).horizon[0]>clock(182).horizon[2]*1.8);
check(clock(121).horizon[2]>clock(121).horizon[0]*2);
check(clock(121).ambient[0]>.50 && clock(121).light>=.25);
check(clock(121).lunar>.98 && clock(121).solar===0);
check(clock(0).solar>.98 && clock(0).lunar===0);
for(let f=1;f<SKY_CYCLE*10;f++){
  const a=clock((f-1)/10),b=clock(f/10);
  for(const key of SKY_FIELDS)for(let k=0;k<3;k++)check(Math.abs(a[key][k]-b[key][k])<.009,key+' transition at '+f);
  for(const key of ['solar','lunar','night','light','rain'])check(Math.abs(a[key]-b[key])<.032,key+' envelope at '+f);
}
for(const t of [0,80,121,176,278,411]){
  const trial=trailAtmosphere(t,185,seed,true);
  check.equal(trial.period,'Daylight');check.equal(trial.rain,0);
  check.deepEqual(trial.horizon,clock(0).horizon);
  const low=trailAtmosphere(t,185,seed,false,false,true);
  check.deepEqual(low.horizon,clock(t).horizon);check.equal(low.cloudTime,0);check.equal(low.rain,clock(t).rain);
}
setRoute(makeRoute(123));const old=clock(182);
setRoute(makeRoute(821,2));check.deepEqual(old,clock(182));
const p=uAtmosphereSky.skyField(),rgba=c=>[c&255,(c>>>8)&255,(c>>>16)&255];
check.equal(p.byteLength,128*128*4);
const stars=p.filter((v,k)=>(k&3)===3&&v>0).length;
check(stars>=80&&stars<=230,'sparse fixed stars, no added texture');
const canvas=(t,inside=0)=>{const a=clock(t);return uAtmosphereSky.camera(960,540,{eye:[0,0,0],target:[0,0,1],inside,weather:a,rain:a.rain,opening:a.opening,clouds:a.clouds});};
const line=(t,inside)=>{const c=canvas(t,inside);return rgba(uAtmosphereSky.shadeSky(p,0,.4,Math.sqrt(.84),c));};
const day=line(0),dusk=line(77),night=line(121),dawn=line(182),shaft=line(121,.7);
check(day[0]>night[0]*2 && day[1]>night[1]*2 && day[2]>night[2]*2);
check(dusk[0]>dusk[1] && dawn[0]>dawn[1],'warm horizons render, not only change labels');
check(night[2]>night[0]+30 && shaft[2]>24,'sky remains legible from a night shaft');
const c=canvas(121),m=c.weather.moon;
const moon=rgba(uAtmosphereSky.shadeSky(p,...m,c)),air=rgba(uAtmosphereSky.shadeSky(p,m[0],m[1]+.045,m[2]-.040,c));
check(moon[2]>air[2]+30,'moon disc brighter than neighboring cloud/sky');
`,ctx);
console.log('Fixed sky transitions, seeded weather, clear Time Trial, meaningful sky colors and moon, sparse static stars and reduced motion verified.');
