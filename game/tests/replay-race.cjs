// Optional migration oracle. Supply the reference checkout and a temporary
// trace directory. Nothing from the old engine ships inside the client.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [ref,out]=process.argv.slice(2);
if(!ref||!out)throw Error('Usage: node tests/replay-race.cjs <reference game> <trace dir>');
const old=new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(path.resolve(ref,'src/physics.wasm')))).exports;
const host=require('./blood-host.cjs').create(),current=new host.Rider();
let seed=23,tick=0;
function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const traces=[[],[]];
for(let r=0;r<20;r++){
  const start=[r%5,random()*10-5,random()*16-8,8+random()*30,r%2?1100:0,random()*6.28];
  for(const s of [old,current])s.start_segment(...start);
  for(let i=0;i<3200;i++,tick++){
    const inputs=[[1/120,1/60,1/30,.25,0,.001,1/70][i%7],random()*3-1.5,random()*3-1.5];
    if(i===2)inputs[0]=NaN;
    const event=i%89===0?1:i%47===0?3:i%73===0?4:i%153===0?5:0;
    for(const [which,s] of [old,current].entries()){
      if(event)s.event(event);
      s.step(...inputs);
      const signal=s.take_signals();
      const a={tick,state:{r,finished:s.get(6),leaves:s.get(8)},events:[event,signal],
        continuous:{pose:[0,1,2,3,5,9,10].map(k=>s.get(k))}};
      if(which)assert.deepEqual(a,last);
      else last=a;
      if(signal||event||i%32===0||i===3199)traces[which].push(JSON.stringify(a));
    }
  }
}
var last;
for(let i=0;i<2;i++)fs.writeFileSync(path.join(out,['race-original','race-blood'][i]+'.jsonl'),traces[i].join('\n')+'\n');
current.dispose();
console.log(tick+' exact ticks, '+traces[0].length+' trace checkpoints');
