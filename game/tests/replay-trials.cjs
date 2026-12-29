// Compare complete records via the real page scheduler on a private memory
// storage fixture. Accept a reference checkout, never a user's saved data.
'use strict';
const assert=require('node:assert/strict'),path=require('node:path');
const baseline=require(path.resolve(process.argv[2],'tests/trail-reading.cjs'));
const port=require('./trail-reading.cjs');
async function finish(env,seed,edition,drive){
  const mem={value:JSON.stringify({seed,edition,time:200}),writes:0};
  const game=await env.page(mem);
  game.click('replay');
  if(drive)game.key('ArrowUp',true);
  let frame=0;
  while(game.nodes.shell.dataset.view==='playing'&&frame++<14000){
    if(drive&&frame===117)game.key('ArrowRight',true);
    if(drive&&frame===155)game.key('ArrowRight',false);
    game.step(drive?[18,16,30,31,60,101,17,12,250][frame%9]:1000/60);
  }
  assert.equal(game.nodes.shell.dataset.view,'finished');
  const stats=Object.fromEntries(game.nodes.results.children.map(r=>r.children.map(e=>e.textContent)));
  return {frame,holes:+stats['Hollows taken'],writes:mem.writes,record:JSON.parse(mem.value)};
}
async function run(){
  let records=0;
  for(const drive of [false,true])for(const edition of [1,2,3]){
    const holes=[];
    for(const seed of [17,93411,70311,65491,129033,84421,417,736194]){
      const one=await finish(baseline,seed,edition,drive);
      holes.push(one.holes);
      const two=await finish(port,seed,edition,drive);
      assert.equal(two.frame,one.frame);
      assert.equal(two.holes,one.holes);
      assert.equal(two.writes,one.writes);
      const a=one.record,b=two.record;
      assert.equal(a.time,b.time);
      assert.deepEqual(a.splits,b.splits);
      assert.deepEqual(a.ghost?.layers,b.ghost?.layers);
      assert(a.ghost?.path===b.ghost?.path,'trace mismatch for '+seed+' edition '+edition);
      assert.deepEqual(one,two);
      records++;
    }
    console.log({drive,edition,holes});
  }
  console.log(records+' exact records incl. splits, timestamps, layers and ghost bytes');
}
run().catch(e=>{console.error(e);process.exitCode=1});
