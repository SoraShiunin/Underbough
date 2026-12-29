const ROOT='/api/multi/';
const CAP=6, LIMIT=150, PRESENCE=30_000, LOBBY_TTL=12*60_000, RUN_TTL=3*60*60_000, FINISH=1100;
const CUTOFF=2048, COUNTDOWN=3500, PREP_LIMIT=120_000;
const idRegex=/^[a-f0-9]{24}$/;
const tokenRegex=/^[a-f0-9]{48}$/;
const codeRegex=/^[A-F0-9]{10}$/;
const racerRegex=/^[a-f0-9]{32}$/i;
const dailyClock=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'});
const dailyDate=now=>{
  const parts=Object.fromEntries(dailyClock.formatToParts(now).map(p=>[p.type,p.value]));
  return parts.year+'-'+parts.month+'-'+parts.day;
};
function dailySeed(day,mode){
  let hash=2166136261;
  for(const char of `underbough-public-v1|${day}|${mode}`) hash=Math.imul(hash^char.charCodeAt(0),16777619);
  return hash>>>0;
}
const racerOptionsOK=b=>(b.racerKey===undefined||typeof b.racerKey==='string'&&racerRegex.test(b.racerKey))
  &&(b.ranked===undefined||typeof b.ranked==='boolean');
const racerIdentity=(b,day)=>day&&b.ranked!==false&&b.racerKey?
  digest('underbough-leaderboard-v1|'+day+'|'+b.racerKey.toLowerCase()):null;
const racerName=key=>'Guest '+key.slice(0,6).toUpperCase();
const hex=bytes=>Array.from(bytes,x=>x.toString(16).padStart(2,'0')).join('');
const random=n=>hex(crypto.getRandomValues(new Uint8Array(n)));
const digest=async token=>hex(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(token))));
const json=(obj,status=200)=>Response.json(obj,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
const err=(code,status)=>json({error:code},status);

async function body(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||'')) return;
  if((+request.headers.get('content-length')||0)>CUTOFF||!request.body) return;
  const reader=request.body.getReader(), chunks=[];
  let size=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>CUTOFF){await reader.cancel();return;}
    chunks.push(value);
  }
  const bytes=new Uint8Array(size);
  let offset=0;
  for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  try{
    const value=JSON.parse(new TextDecoder().decode(bytes));
    return value&&typeof value==='object'&&!Array.isArray(value)?value:undefined;
  }catch{return;}
}
const q=(db,sql,...args)=>db.prepare(sql).bind(...args);
const changed=result=>Number(result.meta?.changes||0)>0;
const live=(db,id,now)=>q(db,'SELECT * FROM ub_rooms WHERE id=? AND expires_at>?',id,now).first();

async function view(db,room,id,now,token,scoreCheck=false){
  const found=await q(db,`SELECT id,x,z,distance,speed,depth,route_key,finished,time,seen_at,ready,racer_hash FROM ub_members
     WHERE room_id=? AND (seen_at>? OR finished=1) ORDER BY joined_at,id LIMIT ?`,room.id,now-PRESENCE,CAP).all();
  const preparing=room.preparing_until!=null&&(room.starts_at===null||room.starts_at>now);
  const activeCount=found.results.filter(p=>p.seen_at>now-PRESENCE).length;
  const readyCount=found.results.filter(p=>p.ready&&p.seen_at>now-PRESENCE).length;
  const players=found.results.map(p=>({id:p.id,name:p.racer_hash?racerName(p.racer_hash):'Guest '+p.id.slice(0,4).toUpperCase(),x:p.x,z:p.z,distance:p.distance,speed:p.speed,depth:p.depth,routeKey:p.route_key,finished:!!p.finished,time:p.time,seenAt:p.seen_at,ready:!!p.ready}));
  const own=found.results.find(p=>p.id===id);
  const scoreRecorded=scoreCheck&&own?.racer_hash&&own.finished&&room.day?
    own.distance>=100&&!!await q(db,'SELECT 1 FROM ub_daily_scores WHERE day=? AND mode=? AND racer_hash=?',room.day,room.mode,own.racer_hash).first():null;
  return json({id:room.id,code:room.code,private:room.code!==null,mode:room.mode,day:room.day??null,ranked:!!own?.racer_hash,scoreRecorded,playerId:id,
    ...(token?{token}:{}),players,serverNow:now,seed:room.seed,startsAt:room.starts_at,preparing,readyCount,activeCount,host:room.host_id===id,capacity:CAP});
}
async function create(db,b,now){
  if(!['endless','trial'].includes(b.mode)||typeof b.private!=='boolean'||!racerOptionsOK(b))return err('invalid_room_settings',400);
  const id=random(12), playerId=random(12), token=random(24), secret=await digest(token);
  const day=b.private?null:dailyDate(now);
  const seed=day?dailySeed(day,b.mode):crypto.getRandomValues(new Uint32Array(1))[0];
  const code=b.private?random(5).toUpperCase():null, racerHash=await racerIdentity(b,day);
  const [, ,insert]=await db.batch([
    q(db,'DELETE FROM ub_rooms WHERE id IN (SELECT id FROM ub_rooms WHERE expires_at<=? LIMIT 100)',now),
    q(db,'DELETE FROM ub_daily_scores WHERE day<?',dailyDate(now-14*86400_000)),
    q(db,`INSERT INTO ub_rooms(id,code,mode,seed,host_id,created_at,expires_at,day)
       SELECT ?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM ub_rooms WHERE expires_at>?)<?`,
       id,code,b.mode,seed,playerId,now,now+LOBBY_TTL,day,now,LIMIT),
    q(db,`INSERT INTO ub_members(room_id,id,secret,joined_at,seen_at,racer_hash)
       SELECT id,?,?,?,?,? FROM ub_rooms WHERE id=?`,playerId,secret,now,now,racerHash,id)
  ]);
  if(!changed(insert))return err('room_capacity_reached',503);
  return view(db,{id,code,mode:b.mode,seed,day,host_id:playerId,starts_at:null},playerId,now,token);
}
async function join(db,b,now){
  if(!racerOptionsOK(b))return err('invalid_room_settings',400);
  const day=dailyDate(now);
  const input=typeof b.room==='string'?b.room.trim():'', id=input.toLowerCase(), code=input.toUpperCase();
  if(!idRegex.test(id)&&!codeRegex.test(code))return err('room_unavailable',404);
  const room=await (idRegex.test(id)?
    q(db,'SELECT * FROM ub_rooms WHERE id=? AND code IS NULL AND expires_at>? AND day=?',id,now,day):
    q(db,'SELECT * FROM ub_rooms WHERE code=? AND expires_at>?',code,now)).first();
  if(!room||room.starts_at!==null||room.preparing_until!==null)return err('room_unavailable',404);
  const playerId=random(12), token=random(24), secret=await digest(token);
  const racerHash=await racerIdentity(b,room.day);
  const [,out]=await db.batch([
    q(db,`DELETE FROM ub_members WHERE room_id=? AND seen_at<=? AND
       EXISTS(SELECT 1 FROM ub_rooms WHERE id=? AND starts_at IS NULL AND preparing_until IS NULL)`,room.id,now-PRESENCE,room.id),
    q(db,`INSERT INTO ub_members(room_id,id,secret,joined_at,seen_at,racer_hash)
       SELECT id,?,?,?,?,? FROM ub_rooms WHERE id=? AND expires_at>? AND starts_at IS NULL AND preparing_until IS NULL
       AND (code IS NOT NULL OR day=?) AND (SELECT COUNT(*) FROM ub_members WHERE room_id=?)<?
       AND (? IS NULL OR NOT EXISTS(SELECT 1 FROM ub_members WHERE room_id=? AND racer_hash=?))`,
       playerId,secret,now,now,racerHash,room.id,now,day,room.id,CAP,racerHash,room.id,racerHash),
    q(db,`UPDATE ub_rooms SET host_id=(SELECT id FROM ub_members WHERE room_id=? ORDER BY joined_at,id LIMIT 1)
       WHERE id=? AND starts_at IS NULL AND preparing_until IS NULL AND NOT EXISTS(SELECT 1 FROM ub_members WHERE room_id=? AND id=ub_rooms.host_id)
       AND EXISTS(SELECT 1 FROM ub_members WHERE room_id=?)`,room.id,room.id,room.id,room.id)
  ]);
  if(!changed(out))return err('room_full_or_started',409);
  return view(db,await live(db,room.id,now)||room,playerId,now,token);
}
function checkedState(s,room,now){
  if(!s||typeof s!=='object'||Array.isArray(s))return;
  const n=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
  const elapsed=Math.max(0,(now-room.starts_at)/1000);
  if(!n(s.x,-128,128)||!n(s.z,0,500_000)||!n(s.distance,0,500_000)||
    !n(s.speed,0,150)||!Number.isInteger(s.depth)||!n(s.depth,0,2048)||
    s.routeKey!==undefined&&(!Number.isInteger(s.routeKey)||!n(s.routeKey,0,4294967295))||
    typeof s.finished!=='boolean'||!n(s.time,0,Math.min(11_000,elapsed+5)))return;
  if(room.mode==='trial'&&(s.distance>FINISH+10||s.finished&&s.distance<FINISH-1))return;
  if(s.distance>(elapsed+5)*150)return;
  return s;
}
async function sync(db,b,now){
  if(typeof b.id!=='string'||!idRegex.test(b.id)||typeof b.token!=='string'||!tokenRegex.test(b.token))
    return err('invalid_session',401);
  if(b.action!==undefined&&!['start','leave'].includes(b.action))return err('invalid_action',400);
  if(b.ready!==undefined&&typeof b.ready!=='boolean')return err('invalid_request',400);
  const secret=await digest(b.token),room=await live(db,b.id,now);
  if(!room)return err('room_unavailable',404);
  const member=await q(db,'SELECT id,seen_at,finished,distance,time,racer_hash FROM ub_members WHERE room_id=? AND secret=?',room.id,secret).first();
  if(!member||member.seen_at<=now-PRESENCE)return err('invalid_session',401);
  const pid=member.id;
  if(b.action==='leave'){
    await db.batch([
      q(db,'DELETE FROM ub_members WHERE room_id=? AND id=?',room.id,pid),
      q(db,`UPDATE ub_rooms SET host_id=(SELECT id FROM ub_members WHERE room_id=? AND seen_at>? ORDER BY joined_at,id LIMIT 1)
         WHERE id=? AND host_id=? AND starts_at IS NULL
         AND EXISTS(SELECT 1 FROM ub_members WHERE room_id=? AND seen_at>?)`,
         room.id,now-PRESENCE,room.id,pid,room.id,now-PRESENCE),
      q(db,`UPDATE ub_rooms SET preparing_until=0
         WHERE id=? AND starts_at>? AND (SELECT COUNT(*) FROM ub_members WHERE room_id=? AND seen_at>?)<2`,
         room.id,now,room.id,now-PRESENCE),
      q(db,'DELETE FROM ub_rooms WHERE id=? AND NOT EXISTS(SELECT 1 FROM ub_members WHERE room_id=? AND seen_at>?)',
        room.id,room.id,now-PRESENCE)
    ]);
    return json({ok:true});
  }
  if(room.preparing_until!==null&&(room.preparing_until===0||
      room.starts_at===null&&room.preparing_until<=now))return err('preparation_expired',410);
  if(room.code===null&&room.starts_at===null&&room.day!==dailyDate(now))return err('room_day_ended',410);
  if(b.action==='start'){
    if(room.host_id!==pid)return err('host_only',403);
    const outcome=await q(db,`UPDATE ub_rooms SET preparing_until=?, expires_at=MAX(expires_at,?)
       WHERE id=? AND host_id=? AND expires_at>? AND starts_at IS NULL AND preparing_until IS NULL AND
       (SELECT COUNT(*) FROM ub_members WHERE room_id=? AND seen_at>?)>=2`,
       now+PREP_LIMIT,now+PREP_LIMIT+PRESENCE,room.id,pid,now,room.id,now-PRESENCE).run();
    if(!changed(outcome))return err('need_two_active_players_or_already_started',409);
  }
  if(room.preparing_until!==null&&room.starts_at===null){
    // Acknowledge readiness and schedule the countdown in one atomic DB batch.
    // Inactive members no longer hold up the room; there must still be two present.
    await db.batch([
      q(db,`UPDATE ub_members SET seen_at=MAX(seen_at,?), ready=MAX(ready,?)
        WHERE room_id=? AND id=? AND seen_at>?
        AND EXISTS(SELECT 1 FROM ub_rooms WHERE id=? AND starts_at IS NULL AND preparing_until>?)`,
        now,b.ready===true?1:0,room.id,pid,now-PRESENCE,room.id,now),
      q(db,`UPDATE ub_rooms SET starts_at=?, expires_at=?, launch_count=(SELECT COUNT(*) FROM ub_members WHERE room_id=? AND seen_at>?)
        WHERE id=? AND starts_at IS NULL AND preparing_until>? AND
        (SELECT COUNT(*) FROM ub_members WHERE room_id=? AND seen_at>?)>=2 AND NOT EXISTS
        (SELECT 1 FROM ub_members WHERE room_id=? AND seen_at>? AND ready=0)`,
        now+COUNTDOWN,now+RUN_TTL,room.id,now-PRESENCE,room.id,now,room.id,now-PRESENCE,room.id,now-PRESENCE)
    ]);
  }
  const active=room.starts_at!==null&&room.starts_at<=now;
  if(b.state!==undefined&&active){
    const s=checkedState(b.state,room,now);
    if(!s)return err('invalid_progress',400);
    if(b.seq!==undefined&&(!Number.isSafeInteger(b.seq)||b.seq<0))return err('invalid_progress',400);
    const seq=b.seq??now;
    const eligible=s.finished&&!member.finished&&s.distance>=100&&room.code===null&&room.day!=null&&room.launch_count>=2&&!!member.racer_hash;
    const record=eligible&&member.distance>=5&&s.time>=member.time
      &&s.time>=s.distance/45
      &&s.time<=(now-room.starts_at)/1000+2;
    if(eligible&&!record){
      // An immediate/implausible finish cannot freeze the member's first result; they can resend valid progress.
      return err('invalid_ranked_finish',400);
    }
    const progress=q(db,`UPDATE ub_members SET seen_at=?, x=?,z=?,distance=?,speed=?,depth=?,route_key=?,finished=?,time=?,seq=?
       WHERE room_id=? AND id=? AND seq<? AND distance<=?+0.001 AND finished=0 AND seen_at<=?`,
       now,s.x,s.z,s.distance,s.speed,s.depth,s.routeKey??room.seed,s.finished?1:0,s.time,seq,room.id,pid,seq,s.distance,now-90);
    if(record){
      await db.batch([progress,q(db,`INSERT INTO ub_daily_scores(day,mode,racer_hash,distance,time)
        SELECT r.day,r.mode,m.racer_hash,m.distance,m.time FROM ub_rooms r
        JOIN ub_members m ON m.room_id=r.id
        WHERE r.id=? AND r.code IS NULL AND r.launch_count>=2 AND r.preparing_until>0
        AND m.ready=1 AND m.id=? AND m.finished=1 AND m.seq=? AND m.seen_at=? AND m.racer_hash IS NOT NULL
        AND ((SELECT COUNT(*) FROM ub_daily_scores WHERE day=r.day AND mode=r.mode)<3000
          OR EXISTS(SELECT 1 FROM ub_daily_scores WHERE day=r.day AND mode=r.mode AND racer_hash=m.racer_hash))
        ON CONFLICT(day,mode,racer_hash) DO UPDATE SET distance=excluded.distance,time=excluded.time
        WHERE (excluded.mode='trial' AND excluded.time<ub_daily_scores.time)
          OR (excluded.mode='endless' AND (excluded.distance>ub_daily_scores.distance
             OR (excluded.distance=ub_daily_scores.distance AND excluded.time<ub_daily_scores.time)))`,
        room.id,pid,seq,now)]);
    }else{
      await progress.run();
    }
    // Finished members and throttled packets retain presence without changing a result.
    await q(db,'UPDATE ub_members SET seen_at=? WHERE room_id=? AND id=? AND seen_at<=?',now,room.id,pid,now-750).run();
  }else{
    await q(db,'UPDATE ub_members SET seen_at=? WHERE room_id=? AND id=? AND seen_at<=?',now,room.id,pid,now-750).run();
    if(room.starts_at===null&&member.seen_at<=now-750){
      await q(db,`UPDATE ub_rooms SET host_id=(SELECT id FROM ub_members WHERE room_id=? AND seen_at>? ORDER BY joined_at,id LIMIT 1)
       WHERE id=? AND starts_at IS NULL AND NOT EXISTS
       (SELECT 1 FROM ub_members WHERE room_id=? AND id=ub_rooms.host_id AND seen_at>?)`,
       room.id,now-PRESENCE,room.id,room.id,now-PRESENCE).run();
    }
  }
  const latest=await live(db,room.id,now);
  if(latest?.preparing_until===0)return err('preparation_expired',410);
  return latest?view(db,latest,pid,now,undefined,b.state?.finished===true):err('room_unavailable',404);
}
export async function handleRooms(request,env){
  const url=new URL(request.url), now=Date.now(), db=env?.DB;
  if(!url.pathname.startsWith(ROOT))return err('not_found',404);
  if(!db)return err('rooms_unavailable',503);
  const command=url.pathname.slice(ROOT.length);
  const origin=request.headers.get('origin');
  if((origin&&origin!==url.origin)||request.headers.get('sec-fetch-site')==='cross-site')return err('origin_not_allowed',403);
  try{
    if(command==='leaderboard'){
      if(request.method!=='GET')return err('method_not_allowed',405);
      const mode=url.searchParams.get('mode'),day=dailyDate(now);
      if(!['trial','endless'].includes(mode))return err('invalid_mode',400);
      const order=mode==='trial'?'time ASC,distance DESC,racer_hash':'distance DESC,time ASC,racer_hash';
      const data=await q(db,`SELECT racer_hash,distance,time FROM ub_daily_scores WHERE day=? AND mode=? ORDER BY ${order} LIMIT 25`,
        day,mode).all();
      return json({day,mode,entries:data.results.map(e=>({name:racerName(e.racer_hash),distance:e.distance,time:e.time}))});
    }
    if(command==='rooms'){
      if(request.method!=='GET')return err('method_not_allowed',405);
      const data=await q(db,`SELECT r.id,r.mode,r.day,COUNT(m.id) AS players FROM ub_rooms r
        JOIN ub_members m ON m.room_id=r.id AND m.seen_at>? WHERE r.code IS NULL
        AND r.starts_at IS NULL AND r.preparing_until IS NULL AND r.expires_at>? AND r.day=? GROUP BY r.id,r.mode,r.created_at
        HAVING COUNT(m.id)<? ORDER BY r.created_at DESC LIMIT 50`,now-PRESENCE,now,dailyDate(now),CAP).all();
      return json({rooms:data.results.map(r=>({...r,capacity:CAP}))});
    }
    if(!['create','join','sync'].includes(command))return err('not_found',404);
    if(request.method!=='POST')return err('method_not_allowed',405);
    const b=await body(request);
    if(!b)return err('invalid_request',400);
    if(command==='create')return await create(db,b,now);
    if(command==='join')return await join(db,b,now);
    return await sync(db,b,now);
  }catch{
    return err('rooms_unavailable',503);
  }
}

