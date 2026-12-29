const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = (file) => fs.readFileSync(path.join(__dirname, '../src', file), 'utf8');
const ctx = require('./blood-host.cjs').context({check:assert});
for(const name of ['route.js','spatial-trail.js','hollow-shaft.js','spatial-course.js'])
  vm.runInContext(src(name),ctx,{filename:name});
vm.runInContext(`
  const key=(r)=>JSON.stringify([r.waves,r.contacts]);
  check(key(makeRoute(417))===key(makeRoute(417)),'same seed gives same course');
  check(key(makeRoute(417))!==key(makeRoute(419)),'different seeds generate new curves and hazards');
  const times=[];
  let leftMouth=0,rightMouth=0,middle=0;
  const patterns=new Set();
  for(let i=0;i<256;i++){
    const seed=Math.imul(i+1, 0x9e3779b1)>>>0;
    const legacy=makeRoute(seed,0,Infinity,1),fresh=makeRoute(seed,0,Infinity,2);
    check.deepEqual(legacy.contacts,fresh.contacts,'surface (including tutorial) unchanged');
    const oldLower=makeRoute(seed,2,Infinity,1),newLower=makeRoute(seed,2,Infinity,2);
    const oldMouth=oldLower.contacts.find(c=>c.kind==='hole'),mouth=newLower.contacts.find(c=>c.kind==='hole');
    check(Math.abs(oldMouth.x)<=.30,'all legacy lowers preserve the original centered tutorial');
    if(mouth.x< -2)leftMouth++;else if(mouth.x>2)rightMouth++;else middle++;
    check(newLower.contacts[0].z>=40,'landing runway stays hazard-free');
    patterns.add(newLower.contacts.slice(0,2).map(c=>c.kind).join(','));
    check.deepEqual(newLower.contacts,makeRoute(seed,2,Infinity,2).contacts);
    for(const edition of [1,2,3]){
      const r=setRoute(makeRoute(seed,1,Infinity,edition)),o=r.contacts.find(c=>c.kind==='hole')||sectionContacts(r,5).find(c=>c.kind==='hole');
      check.equal(shaftDrop(o,{rot:0,vx:0,speed:30},{z:o.z,x:o.x},[0,0,0],r).lower.edition,edition);
    }
  }
  check.equal(patterns.size,4);check(leftMouth>40&&rightMouth>40&&middle>30);
  resultChoices=[leftMouth,rightMouth,middle];
  for(let seed=1;seed<=48;seed++){
    const r=setRoute(makeRoute(seed,seed%3,Infinity,2));
    const o=r.contacts.find(c=>c.kind==='hole');
    check(hollowContact(o,o.z-8,o.x,o.z+8,o.x)!==null,'swept entry');
    check(hollowContact(o,o.z-1,o.x+o.r*1.3,o.z+.1,o.x+o.r*.65)!==null,'side entry');
    check(hollowContact(o,o.z-8,o.x+o.r*.985,o.z+8,o.x+o.r*.985)===null,'rim graze');
    const lip={z:o.z-(o.length??2.9)*.97,x:o.x};
    const run=(steer,throttle)=>{
      const drop=shaftDrop(o,{rot:.4,vx:0,speed:14+seed%22},lip,[0,0,0],r);
      let result,steps=0,min=Infinity;
      const snapshot=drop.position.slice();
      for(;steps<240&&!result;steps++){
        result=stepShaft(drop,1/120,steer,throttle);
        check(drop.position[1]<min,'falls under gravity');
        min=drop.position[1];
      }
      check(drop.lower.seed!==r.seed&&drop.lower.depth===r.depth+1,'new race under this hole');
      check(result&&result.z>=0&&result.z<31&&Math.abs(result.x)<=4.65001,'lands on generated catch ramp');
      check(drop.bounces>0,'hits the shaft wall');
      check(result.impact>14&&snapshot[1]>drop.position[1]+8.9,'real vertical landing');
      return {result,drop,steps};
    };
    const left=run(-1,-1),right=run(1,1);
    check(left.result.x<right.result.x,'steer changes landing lane');
    check(left.result.speed<right.result.speed,'throttle changes exit speed '+seed+' '+left.result.speed+' '+right.result.speed+' '+left.steps+' '+right.steps);
    times.push(left.steps,right.steps);
    refreshContacts(r,1250000+seed*3);
    check(r.contacts.length<=20&&r.contacts.every(o=>o.z>1249600),'bounded hazard history');
  }
  const dead={disposed:0,dispose(h){if(h)this.disposed++;}};
  const course=Object.create(SpatialCourse.prototype);
  course.device=dead;
  const layer=course.newLayer(makeRoute(1));
  layer.cells.set(1,{});layer.valley.set(0,{});layer.groundShadows.set(1,{});
  course.disposeLayer(layer);
  check(dead.disposed===3&&[layer.cells,layer.valley,layer.groundShadows].every(x=>!x.size),'all render handles disposed');
  consoleResult=[Math.min(...times),Math.max(...times)];
`,ctx);
(async()=>{
  const load=async()=>new (require('./blood-host.cjs').create().Rider)();
  const endless=await load(),race=await load();
  endless.start_segment(0,0,0,17,0,0);
  race.start_segment(0,0,0,17,1100,0);
  for(let i=0;i<5000;i++){endless.step(1/60,0,1);race.step(1/60,0,1);}
  assert.ok(endless.get(0)>2200);assert.equal(endless.get(6),0);
  assert.equal(race.get(0),1100);assert.equal(race.get(6),1);assert.equal(race.take_signals()&2,2);
  race.start_segment(9,1.3,-1.7,22,209,.4);
  assert.ok(Math.abs(race.get(1)-1.3)<1e-5);assert.equal(race.get(2),22);assert.ok(race.get(10)<0);
  race.step(1/60,0,0);
  assert.ok(race.get(0)>9&&race.get(0)<10);
  console.log('256 first lower trail openings (left/right/center): '+ctx.resultChoices.join('/')+'; four ordered hazard combinations, legacy surface and lower routes verified.');
  console.log('48 seeds, 96 steered/braked drops, deterministic geometry/windows, GPU handle eviction, endless >2,200 m, timed finish at exactly 1,100 m, landing momentum hand-off.');
})().catch(err=>{console.error(err);process.exitCode=1;});
