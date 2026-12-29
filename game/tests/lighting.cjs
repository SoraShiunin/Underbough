const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const context = require('./blood-host.cjs').context({check:assert});
vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/route.js'),'utf8'),context);
vm.runInContext(`
const closed=trailLight(0), sunny=trailLight(78);
check.equal(closed.opening,0);
check.equal(sunny.opening,1);
check.ok(sunny.clouds < closed.clouds * .15);
for(let z=0;z<2480;z++){
  let a=trailLight(z),b=trailLight(z+1);
  check.ok(a.opening>=0 && a.opening<=1 && a.clouds>=0 && a.clouds<=1);
  check.ok(Math.abs(a.opening-b.opening)<.030 && Math.abs(a.clouds-b.clouds)<.016);
  check.deepEqual(a,trailLight(z+620));
}
const storm=trailLight(78,.8);
check.ok(storm.opening<sunny.opening*.4&&storm.clouds>sunny.clouds+.6,'the shared rain value guides both cloud cover and sun');
const periods=[];
for(let i=1;i<=38;i++){
  const seed=Math.imul(i,0x5964e343)>>>0;
  let previous=0,start=null,lastEnd=0,minDry=Infinity,spells=0;
  for(let n=0;n<RAIN_CYCLE*10*8;n++){
    const t=n/10,wet=trailRain(t,seed);
    check.ok(wet>=0&&wet<=.82);
    check.ok(Math.abs(wet-previous)<.032,'onset and clearing are gradual even at peak derivative');
    if(wet>0&&previous===0){start=t;minDry=Math.min(minDry,t-lastEnd);check(t-lastEnd>=156);}
    if(wet===0&&previous>0){
      const seconds=t-start;
      check(seconds>=36.9&&seconds<=42.1);lastEnd=t;spells++;
    }
    previous=wet;
  }
  check.equal(spells,8,'all storm cycles occur with eight long, dry intervals');
  periods.push(minDry);
}
check.notEqual(trailRain(169,401),trailRain(169,705),'storm schedule depends on the original seed');
setRoute(makeRoute(401));
const peak=trailRain(185,401),oldGrove=groveDampness(100);
setRoute(makeRoute(705,3));
check.equal(trailRain(185,401),peak,'same storm and phase across a shaft/lower trail');
check.notEqual(groveDampness(100),oldGrove,'prop moisture remains independent and landscape-specific');
const before=trailLight(155);
setRoute(makeRoute(705,3));
check.deepEqual(before,trailLight(155));
`,context);
console.log('Cloud/sun response, gradual rain, ≥156 s dry, 37–42 s wet, eight repeat cycles across 38 seeds and continuity across hollows verified.');
