const assert=require('node:assert/strict'), vm=require('node:vm'), fs=require('node:fs');
const src=n=>fs.readFileSync(require('node:path').join(__dirname,'../src',n),'utf8');
const lib=require('./blood-host.cjs').context({check:assert});
for(const f of ['route.js','spatial-trail.js','hollow-shaft.js'])vm.runInContext(src(f),lib);
vm.runInContext(`
  const holes=(route,a,b)=>Array.from({length:b-a+1},(_,i)=>sectionContacts(route,a+i)).flat().filter(o=>o.kind==='hole');
  const current=[0,0,0], old=[0,0], sides=[0,0], lowerChoices=[0,0,0];
  let gap=Infinity,maxGap=0,afterFall=Infinity;
  for(let i=1;i<=512;i++){
    const seed=Math.imul(i,0x9e3779b1)>>>0;
    const trial=setRoute(makeRoute(seed,0,1100));
    const edition2=makeRoute(seed,0,1100,2);
    const candidates=holes(trial,0,6),first=candidates[0];
    current[candidates.length]++;old[0]+=holes(edition2,0,6).length;old[1]++;
    check(candidates.length>=1&&candidates.length<=2,'one or two deliberate side choices per new root time trial');
    check(first.z>=221&&first.z<243,'first optional hole is after the beginning');
    check.equal(hollowContact(first,first.z-9,0,first.z+9,0),null,'centre is clear');
    check(hollowContact(first,first.z-9,first.x,first.z+9,first.x)!==null,'side opening remains reachable');
    const landRng=stream(seed^0xf9a82343);
    for(const speed of [8,19,37]){
      const lip={z:first.z-first.length*.97,x:first.x};
      const drop=shaftDrop(first,{rot:0,vx:0,speed},lip,[0,0,0],trial);
      let result,n=0,steer=landRng()*2-1;
      while(!result&&n++<240)result=stepShaft(drop,1/120,steer,speed===8?-1:speed===37?1:0);
      check(result&&result.z>=0&&result.z<31,'shaft still lands even at full braking or boost');
      // Distance already covered in the shaft is included in the remaining time-trial budget.
      const distanceAtLanding=lip.z+result.z;
      drop.lower.limit=result.z+1100-distanceAtLanding;
      const after=holes(drop.lower,0,6);
      if(speed===19)lowerChoices[1+after.length]++;
      check(after.length<=1,'lower layer must not add more than one new choice during the race');
      drop.lower.limit=Infinity;
      const pending=holes(drop.lower,0,7)[0];
      afterFall=Math.min(afterFall,pending.z-result.z);
      check(pending.z-result.z>=550,'leave ample recovery after a real landing');
    }
    const endless=makeRoute(seed,0,Infinity);
    for(const start of [0,5555,5555555]){
      const later=holes(endless,start,start+32);
      for(let j=1;j<later.length;j++){
        const d=later[j].z-later[j-1].z;gap=Math.min(gap,d);maxGap=Math.max(maxGap,d);
        check(d>=518&&d<923,'random access to distant sections preserves low density');
      }
      if(start>0){
        refreshContacts(endless,(start+4)*ROUTE_SECTION+25);
        check(endless.contacts.length<=20,'densities do not grow with course length');
      }
    }
    for(const mouth of candidates){
      sides[Number(mouth.x>0)]++;
      const routeSection=Math.floor(mouth.z/ROUTE_SECTION);
      check(sectionContacts(trial,routeSection).every(o=>o.i===mouth.i||Math.abs(o.z-mouth.z)>45),'no nearby hops obscure the choice');
    }
  }
  check(current[1]>75&&current[2]>300);
  check(lowerChoices[1]>75&&lowerChoices[2]>300);
  check(sides.every(x=>x>350));
  result={samples:512,rootOne:current[1],rootTwo:current[2],dropThenOne:lowerChoices[1],dropThenTwo:lowerChoices[2],
   oldMean: +(old[0]/old[1]).toFixed(2),newMean:+((current[1]+2*current[2])/512).toFixed(2),
   spacing:[gap.toFixed(1),maxGap.toFixed(1)],minAfterLanding:afterFall.toFixed(1)};
`,lib);
console.log('Seeded rare openings, complete endless windows, and real landings:',lib.result);
