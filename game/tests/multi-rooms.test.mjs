import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {handleRooms} from '../worker/rooms.mjs';
function fixture(start=1_000_000){
 const sql=new DatabaseSync(':memory:');
 sql.exec('PRAGMA foreign_keys=ON');
 for(const n of ['0000_multi_rooms.sql','0001_multi_room_preparation.sql','0002_multi_daily_scores.sql'])
  sql.exec(readFileSync(new URL('../drizzle/'+n,import.meta.url),'utf8'));
 class Statement{
  constructor(query,args=[]){this.query=query;this.args=args;}
  bind(...args){return new Statement(this.query,args);}
  async run(){return {meta:sql.prepare(this.query).run(...this.args)};}
  async first(){return sql.prepare(this.query).get(...this.args)??null;}
  async all(){return {results:sql.prepare(this.query).all(...this.args)};}
 }
 const DB={prepare(sql){return new Statement(sql)},async batch(commands){
  sql.exec('BEGIN IMMEDIATE');
  try{const res=[]; for(const cmd of commands)res.push(await cmd.run());sql.exec('COMMIT');return res;}
  catch(e){sql.exec('ROLLBACK');throw e;}
 }};
 const base='https://test.example';
 let now=start;
 let chain=Promise.resolve();
 function call(path,payload,extra={}){
  const doCall=async()=>{
   const saved=Date.now;Date.now=()=>now;
   try{
    const options={method:payload===undefined?'GET':'POST',
      headers:{'content-type':'application/json',origin:base,...extra},
      ...(payload===undefined?{}:{body:JSON.stringify(payload)})};
    const r=await handleRooms(new Request(base+'/api/multi/'+path,options),{DB});
    return [r.status,await r.json()];
   }finally{Date.now=saved;}
  };
  const pending=chain.then(doCall);chain=pending.catch(()=>{});return pending;
 }
 const bump=ms=>now+=ms;
 return {sql,call,bump};
}
const state=(args={})=>({x:1,z:2,distance:2,speed:19,depth:0,routeKey:80423,finished:false,time:.12,...args});
test('public race, scoped start, countdown, seed, synchronized progress and finish', async()=>{
 const {sql,call,bump}=fixture();
 const [started,a]=await call('create',{mode:'trial',private:false});
 assert.equal(started,200);assert.equal(a.host,true);assert.equal(a.startsAt,null);assert.equal(a.players.length,1);assert.equal(a.code,null);
 assert.equal((await call('sync',{id:a.id,token:a.token,action:'start'}))[0],409);
 const [,directory]=await call('rooms');
 assert.deepEqual(directory.rooms,[{id:a.id,mode:'trial',day:'1970-01-01',players:1,capacity:6}]);
 const [,b]=await call('join',{room:a.id});
 assert.equal(b.id,a.id);assert.equal(b.host,false);assert.equal(b.seed,a.seed);assert.equal(b.players.length,2);
 assert.equal((await call('sync',{id:a.id,token:b.token,action:'start'}))[0],403);
 const [,lobby]=await call('sync',{id:a.id,token:a.token,action:'start'});
 assert.equal(lobby.startsAt,null);assert.equal(lobby.preparing,true);assert.equal(lobby.readyCount,0);
 const [,hostReady]=await call('sync',{id:a.id,token:a.token,ready:true});
 assert.equal(hostReady.startsAt,null);assert.equal(hostReady.readyCount,1);
 bump(12_000);
 const [,second]=await call('sync',{id:b.id,token:b.token,ready:true});
 assert.equal(second.readyCount,2);assert.equal(second.startsAt,second.serverNow+3500);
 assert.equal(second.preparing,true);
 assert.deepEqual((await call('rooms'))[1].rooms,[]);
 assert.equal((await call('join',{room:a.id}))[0],404);
 assert.equal((await call('sync',{id:a.id,token:a.token,state:state()}))[1].players.find(p=>p.id===a.playerId).distance,0);
 bump(4500);
 assert.equal((await call('sync',{id:a.id,token:a.token,state:state({routeKey:-1})}))[0],400);
 const [ok,three]=await call('sync',{id:a.id,token:a.token,state:state(),seq:2});
 assert.equal(ok,200);const row=three.players.find(p=>p.id===a.playerId);
 assert.equal(row.distance,2);assert.equal(row.routeKey,80423);
 assert.equal(three.token,undefined);
 bump(800);
 await call('sync',{id:a.id,token:a.token,state:state({distance:3}),seq:1});
 assert.equal(sql.prepare('SELECT distance FROM ub_members WHERE id=?').get(a.playerId).distance,2);
 const [,peer]=await call('sync',{id:b.id,token:b.token});
 assert.equal(peer.players.find(p=>p.id===a.playerId).routeKey,80423);
 bump(10_000);
 await call('sync',{id:a.id,token:a.token,state:state({z:1100,distance:1100,finished:true,time:10}),seq:3});
 bump(1800);
 const [,finish]=await call('sync',{id:a.id,token:a.token,state:state({distance:1100,finished:true,time:11}),seq:4});
 assert.equal(finish.players.find(p=>p.id===a.playerId).time,10);
 assert.equal(finish.players.find(p=>p.id===a.playerId).finished,true);
});
test('private room needs code and does not appear publicly; host handover and empty cleanup', async()=>{
 const {call,sql}=fixture();
 const [,a]=await call('create',{mode:'endless',private:true});
 assert.match(a.code,/^[A-F0-9]{10}$/);assert.deepEqual((await call('rooms'))[1].rooms,[]);
 assert.equal((await call('join',{room:a.id}))[0],404);
 assert.equal((await call('sync',{id:a.id,token:'a'.repeat(48)}))[0],401);
 const [,b]=await call('join',{room:a.code.toLowerCase()});
 assert.equal(b.mode,'endless');assert.equal(b.seed,a.seed);
 assert.equal((await call('sync',{id:a.id,token:a.token,action:'leave'}))[0],200);
 assert.equal((await call('sync',{id:b.id,token:b.token}))[1].host,true);
 await call('sync',{id:b.id,token:b.token,action:'leave'});
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM ub_rooms').get().n,0);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM ub_members').get().n,0);
});
test('bounds, origin, expiry, replacement of inactive host and room capacity', async()=>{
 const {call,bump,sql}=fixture();
 assert.equal((await call('create',{mode:'trial',private:true},{origin:'https://outside.example'}))[0],403);
 assert.equal((await call('create',{mode:'invalid',private:true}))[0],400);
 assert.equal((await call('create',{mode:'trial',private:true,extra:'a'.repeat(2500)}))[0],400);
 const [,a]=await call('create',{mode:'trial',private:false});
 for(let i=0;i<5;i++){assert.equal((await call('join',{room:a.id}))[0],200);}
 assert.equal((await call('join',{room:a.id}))[0],409);
 assert.deepEqual((await call('rooms'))[1].rooms,[]);
 bump(31_000);
 const [st,b]=await call('join',{room:a.id});
 assert.equal(st,200);assert.equal(b.host,true);assert.equal(b.players.length,1);
 assert.equal((await call('sync',{id:a.id,token:a.token}))[0],401);
 bump(750_000);
 assert.equal((await call('join',{room:a.id}))[0],404);
 await call('create',{mode:'trial',private:false});
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM ub_rooms').get().n,1);
 assert.equal(sql.prepare('SELECT COUNT(*) AS n FROM ub_members').get().n,1);
});


test('preparation seals rooms, waits for slow rider and never resets an assigned launch', async()=>{
 const {call,bump}=fixture();
 const [,host]=await call('create',{mode:'trial',private:false});
 const [,guest]=await call('join',{room:host.id});
 const [,early]=await call('sync',{id:guest.id,token:guest.token,ready:true});
 assert.equal(early.readyCount,0);
 assert.equal((await call('sync',{id:host.id,token:host.token,action:'start'}))[0],200);
 assert.deepEqual((await call('rooms'))[1].rooms,[]);
 assert.equal((await call('join',{room:host.id}))[0],404);
 assert.equal((await call('sync',{id:host.id,token:host.token,action:'start'}))[0],409);
 for(let i=0;i<5;i++){
  bump(7000);
  const [,hostStatus]=await call('sync',{id:host.id,token:host.token,ready:true});
  assert.equal(hostStatus.startsAt,null);assert.equal(hostStatus.readyCount,1);
  const [,guestStatus]=await call('sync',{id:guest.id,token:guest.token,ready:false});
  assert.equal(guestStatus.startsAt,null);assert.equal(guestStatus.activeCount,2);
 }
 const [,finalAck]=await call('sync',{id:guest.id,token:guest.token,ready:true});
 assert.equal(finalAck.readyCount,2);
 bump(1000);
 const [,repeat]=await call('sync',{id:guest.id,token:guest.token,ready:true});
 assert.equal(repeat.startsAt,finalAck.startsAt);
 bump(2600);
 const [,race]=await call('sync',{id:host.id,token:host.token,ready:true});
 assert.equal(race.preparing,false);
 assert.equal(race.startsAt,finalAck.startsAt);
});
test('inactive guest cannot block two ready riders, never starts with only one; sealed timeout', async()=>{
 const {call,bump}=fixture();
 const [,a]=await call('create',{mode:'endless',private:true});
 const [,b]=await call('join',{room:a.code});
 const [,c]=await call('join',{room:a.code});
 await call('sync',{id:a.id,token:a.token,action:'start'});
 await call('sync',{id:a.id,token:a.token,ready:true});
 bump(22_000);
 await call('sync',{id:a.id,token:a.token,ready:true});
 const [,bReady]=await call('sync',{id:b.id,token:b.token,ready:true});
 assert.equal(bReady.readyCount,2);assert.equal(bReady.startsAt,null);
 bump(9000);
 const [,released]=await call('sync',{id:a.id,token:a.token,ready:true});
 assert.equal(released.activeCount,2);assert.equal(released.startsAt,released.serverNow+3500);
 assert.equal((await call('sync',{id:c.id,token:c.token,ready:true}))[0],401);
 // A known departure before scheduled start cancels instead of racing solo.
 await call('sync',{id:b.id,token:b.token,action:'leave'});
 assert.deepEqual(await call('sync',{id:a.id,token:a.token,ready:true}),[410,{error:'preparation_expired'}]);

 const [,single]=await call('create',{mode:'endless',private:false});
 await call('join',{room:single.id});
 await call('sync',{id:single.id,token:single.token,action:'start'});
 for(let i=0;i<6;i++) {
   bump(19_000);
   const [,pending]=await call('sync',{id:single.id,token:single.token,ready:true});
   assert.equal(pending.startsAt,null);
 }
 bump(6001);
 assert.deepEqual(await call('sync',{id:single.id,token:single.token,ready:true}),[410,{error:'preparation_expired'}]);
 assert.deepEqual((await call('rooms'))[1].rooms,[]);
});

const key=c=>c.repeat(32);
const expectedSeed=(day,mode)=>Array.from('underbough-public-v1|'+day+'|'+mode).reduce((h,c)=>Math.imul(h^c.charCodeAt(0),16777619),2166136261)>>>0;
async function race(f,mode,{racerKey=key('a'),priv=false,ranked,peerKey=key('c')}={}){
 const {call,bump}=f;
 const [created,p]=await call('create',{mode,private:priv,racerKey,ranked});
 assert.equal(created,200);
 const [joined,q]=await call('join',{room:p.code??p.id,racerKey:peerKey});
 assert.equal(joined,200);
 assert.equal((await call('sync',{id:p.id,token:p.token,action:'start'}))[0],200);
 await call('sync',{id:p.id,token:p.token,ready:true});
 const [,ready]=await call('sync',{id:q.id,token:q.token,ready:true});
 assert.equal(ready.readyCount,2);
 bump(4000);
 const submit=(other,stateBits={})=>call('sync',{id:other.id,token:other.token,state:state(stateBits)});
 return {p,q,submit};
}
async function result(f,mode,seconds,distance,settings){
 const r=await race(f,mode,settings);
 f.bump(1000);
 assert.equal((await r.submit(r.p,{z:10,distance:10,time:1}))[0],200);
 if(seconds>20){f.bump(15_000);await f.call('sync',{id:r.p.id,token:r.p.token});f.bump((seconds-16)*1000);}
 else f.bump((seconds-1)*1000);
 const result=await r.submit(r.p,{z:distance,distance,time:seconds,finished:true});
 assert.equal(result[0],200);
 return result[1];
}
test('daily trials share seed, record only once and sort best per day pseudonym',async()=>{
 const f=fixture(Date.parse('2026-07-14T08:00:00Z'));
 const r=await race(f,'trial');
 assert.equal(r.p.day,'2026-07-14');
 assert.equal(r.p.seed,expectedSeed(r.p.day,'trial'));
 assert.equal(r.q.seed,r.p.seed);assert.equal(r.p.ranked,true);
 assert.match(r.p.players[0].name,/^Guest [A-F0-9]{6}$/);
 assert.equal((await r.submit(r.p,{z:1100,distance:1100,time:.2,finished:true}))[0],400);
 f.bump(1000);
 await r.submit(r.p,{z:20,distance:20,time:1});
 f.bump(15_000);
 await f.call('sync',{id:r.p.id,token:r.p.token});
 f.bump(14_000);
 const [ok,finished]=await r.submit(r.p,{z:1100,distance:1100,time:30,finished:true});
 assert.equal(ok,200);assert.equal(finished.scoreRecorded,true);
 f.bump(1000);
 const [repeat,old]=await r.submit(r.p,{z:1100,distance:1100,time:27,finished:true});
 assert.equal(repeat,200);assert.equal(old.scoreRecorded,true);
 assert.equal(old.players.find(x=>x.id===r.p.playerId).time,30);
 assert.equal((await result(f,'trial',32,1100,{racerKey:key('a')})).scoreRecorded,true);
 assert.equal((await result(f,'trial',29,1100,{racerKey:key('b')})).scoreRecorded,true);
 assert.equal((await result(f,'trial',28,1100,{racerKey:key('a')})).scoreRecorded,true);
 const [get,board]=await f.call('leaderboard?mode=trial');
 assert.equal(get,200);
 assert.deepEqual(board.entries.map(e=>e.time),[28,29]);
 assert.deepEqual(board.entries[0],{name:r.p.players[0].name,distance:1100,time:28});
 assert.equal((await f.call('leaderboard?mode=trial',{time:0}))[0],405);
});
test('Lisbon date rotation, ongoing old-day association, stale lobby exclusion',async()=>{
 const f=fixture(Date.parse('2026-07-14T22:59:54Z'));
 const [,oldLobby]=await f.call('create',{mode:'endless',private:false});
 const r=await race(f,'endless');
 assert.equal(r.p.day,'2026-07-14');
 f.bump(1000);
 await r.submit(r.p,{z:10,distance:10,time:1});
 f.bump(10_000);
 const [status,finish]=await r.submit(r.p,{z:200,distance:200,time:11,finished:true});
 assert.equal(status,200);assert.equal(finish.scoreRecorded,true);
 assert.equal(finish.day,'2026-07-14');
 assert.equal((await f.call('join',{room:oldLobby.id}))[0],404);
 assert.equal((await f.call('sync',{id:oldLobby.id,token:oldLobby.token}))[0],410);
 const [,newBoard]=await f.call('leaderboard?mode=endless');
 assert.deepEqual(newBoard,{day:'2026-07-15',mode:'endless',entries:[]});
 assert.equal(f.sql.prepare('SELECT day FROM ub_daily_scores').get().day,'2026-07-14');
 const [,sameDay]=await f.call('create',{mode:'endless',private:false});
 assert.equal(sameDay.seed,expectedSeed('2026-07-15','endless'));
 assert.notEqual(sameDay.seed,oldLobby.seed);
});
test('daily Endless is distance-first; private, opted-out and invalid finishes do not rank',async()=>{
 const f=fixture(Date.parse('2026-12-11T09:00:00Z'));
 const privateScore=await result(f,'endless',10,300,{priv:true});
 assert.equal(privateScore.ranked,false);assert.equal(privateScore.scoreRecorded,null);
 const opted=await result(f,'endless',10,300,{ranked:false});
 assert.equal(opted.ranked,false);assert.equal(opted.scoreRecorded,null);
 const r=await race(f,'endless');
 f.bump(1000);await r.submit(r.p,{z:10,distance:10,time:1});
 f.bump(10_000);
 const [rejected]=await r.submit(r.p,{z:200,distance:200,time:1,finished:true});
 assert.equal(rejected,400);
 assert.deepEqual((await f.call('leaderboard?mode=endless'))[1].entries,[]);
 assert.equal((await result(f,'endless',16,300,{racerKey:key('e')})).scoreRecorded,true);
 assert.equal((await result(f,'endless',14,350,{racerKey:key('a')})).scoreRecorded,true);
 assert.equal((await result(f,'endless',12,325,{racerKey:key('a')})).scoreRecorded,true);
 const short=await result(f,'endless',4,75,{racerKey:key('a')});
 assert.equal(short.scoreRecorded,false);
 assert.equal(short.players.find(x=>x.id===short.playerId).finished,true);
 assert.deepEqual((await f.call('leaderboard?mode=endless'))[1].entries.map(x=>x.distance),[350,300]);
});
