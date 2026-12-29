/* Daily Multi scores. Bot records are private to this browser. */
(() => {
  const format=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Lisbon',year:'numeric',month:'2-digit',day:'2-digit'});
  const LOCAL='underbough.daily-bots.v1';
  const DAYS=()=>{const p=Object.fromEntries(format.formatToParts(new Date()).map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;};
  const seed=(day,mode)=>UBlood.stamp('underbough-public-v1|'+day+'|'+mode);
  const formattedDate=day=>{const [y,m,d]=day.split('-').map(Number);return new Intl.DateTimeFormat(undefined,{timeZone:'UTC',month:'long',day:'numeric'}).format(Date.UTC(y,m-1,d));};
  const timeStr=t=>{const cent=Math.round(t*100),minutes=Math.floor(cent/6000),seconds=Math.floor(cent/100)%60;return minutes+':'+String(seconds).padStart(2,'0')+'.'+String(cent%100).padStart(2,'0');}
  const safeScore=s=>s&&typeof s.distance==='number'&&typeof s.time==='number'&&!!UBlood.e.ub_valid_score(s.distance,s.time);
  let cache;
  function read(day){
    try{
      const data=cache??JSON.parse(localStorage.getItem(LOCAL)||'null');
      if(data?.day===day&&data.entries&&typeof data.entries==='object')return data;
    }catch{}
    return {day,entries:{}};
  }
  function bots(day,mode,difficulty){
    const value=read(day).entries[mode+'-'+difficulty];
    return Array.isArray(value)?value.filter(safeScore).slice(0,5):[];
  }
  function record(run,state){
    if(run?.source!=='bots'||run.day!==DAYS()||!safeScore(state))return false;
    const key=run.mode+'-'+run.difficulty, data=read(run.day);
    const ranks=[...bots(run.day,run.mode,run.difficulty),{time:state.time,distance:state.distance}];
    ranks.sort((a,b)=>UBlood.e.ub_rank(+(run.mode==='trial'),a.distance,a.time,b.distance,b.time));
    data.entries[key]=ranks.slice(0,5);cache=data;
    try{localStorage.setItem(LOCAL,JSON.stringify(data));}catch{}
    return data.entries[key][0]?.distance===state.distance&&data.entries[key][0]?.time===state.time;
  }
  function guestKey(){
    const label='underbough.public-guest.v1';
    try{const prior=localStorage.getItem(label);if(/^[a-f0-9]{32}$/.test(prior||''))return prior;}catch{}
    const id=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
    try{localStorage.setItem(label,id);}catch{}
    return id;
  }
  globalThis.UnderboughDaily={day:DAYS,seed,bots,record,guestKey,formattedDate,timeStr};
})();
