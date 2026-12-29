const assert=require('node:assert/strict');
const {test}=require('node:test');
const fs=require('node:fs');
const vm=require('node:vm');

function fixture(now){
  const data=new Map();
  class TestDate extends Date { constructor(...args){super(...(args.length?args:[now]));} }
  const scope={Date:TestDate,Intl,crypto:globalThis.crypto,localStorage:{getItem:k=>data.get(k),setItem:(k,v)=>data.set(k,v)}};
  require('./blood-host.cjs').context(scope);
  vm.runInContext(fs.readFileSync(require('node:path').join(__dirname,'../src/multi-daily.js'),'utf8'),scope);
  return {api:scope.UnderboughDaily,set:value=>now=value};
}

test('Lisbon date rolls over at summer midnight and seed is deterministic',()=>{
  const {api,set}=fixture('2026-07-14T22:59:59Z');
  assert.equal(api.day(),'2026-07-14');
  assert.equal(api.seed('2026-07-14','trial'),api.seed('2026-07-14','trial'));
  assert.notEqual(api.seed('2026-07-14','trial'),api.seed('2026-07-14','endless'));
  set('2026-07-14T23:00:00Z');
  assert.equal(api.day(),'2026-07-15');
  assert.notEqual(api.seed('2026-07-14','trial'),api.seed(api.day(),'trial'));
});
test('Bot score ranking is private local, scoped by mode and difficulty, with daily rollover',()=>{
  const {api,set}=fixture('2026-12-11T23:00:00Z');
  const day=api.day(),r={source:'bots',mode:'trial',difficulty:'standard',day};
  for(let i=40;i>=34;i--)api.record(r,{distance:1100,time:i});
  assert.deepEqual(Array.from(api.bots(day,'trial','standard'),x=>x.time),[34,35,36,37,38]);
  const e={...r,mode:'endless'};
  api.record(e,{distance:321,time:16});api.record(e,{distance:831,time:32});api.record(e,{distance:50,time:5});
  assert.deepEqual(Array.from(api.bots(day,'endless','standard'),x=>x.distance),[831,321,50]);
  assert.equal(api.bots(day,'trial','hard').length,0);
  assert.equal(api.record({...r,source:'online'},{distance:1100,time:14}),false);
  set('2026-12-12T00:00:00Z');
  assert.equal(api.day(),'2026-12-12');
  assert.equal(api.bots(api.day(),'trial','standard').length,0);
  assert.equal(api.record(r,{distance:1100,time:34}),false);
  assert.match(api.guestKey(),/^[a-f0-9]{32}$/);
  assert.equal(api.guestKey(),api.guestKey());
});
