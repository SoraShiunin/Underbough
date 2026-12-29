'use strict';
const {ref,now,compare}=require('./replay-world.cjs');
function compete(seed,edition,difficulty,trial){
  const race=new MultiBotRace(seed,trial,{physicsModule:compiled,edition,difficulty,count:4});
  const result=[race.step(0)];
  for(let i=0;i<155;i++){
    const contestants=race.step([1/30,.1,.25,.5,.75,.73][i%6]);
    result.push(contestants);
    if(contestants.every(o=>o.finished))break;
  }
  race.dispose?.();
  return result;
}
let samples=0;
for(let n=0;n<9;n++){
  const args=[Math.imul(n+1,0x9e3779b1)>>>0,n%3+1,['easy','standard','hard'][Math.floor(n/3)],n%4!==0];
  const a=ref(compete,args),b=now(compete,args);
  compare(a,b,0,'race '+args);
  samples+=a.length*4;
}
console.log(samples+' exact competitor snapshots across all difficulties and editions');
