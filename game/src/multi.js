/* Underbough Multi: offline rivals and anonymous, unranked live rooms. */
(() => {
  'use strict';
  const colors=[[.58,.95,1],[1,.59,.30],[.66,.98,.48],[.94,.66,1],[1,.91,.49],[.45,.82,1],[1,.60,.71],[.78,1,.85]];
  
  const title=m=>m==='trial'?'Time Trial':'Endless';
  const remote=UBlood.block(6);
  const rank=(a,b,trial)=>UBlood.e.ub_standings(+trial,a.distance,a.time,+!!a.finished,b.distance,b.time,+!!b.finished);
  class MultiUI {
    constructor(opts){
      this.start=opts.start;this.exit=opts.exit;this.own=opts.own;this.enabled=opts.enabled;
      this.el=Object.fromEntries(['multi','multi-dialog','multi-options','multi-online','multi-tabs','multi-status','multi-directory','multi-room','multi-code','multi-hud','multi-close','multi-track','multi-level','multi-start','multi-copy','multi-leave','multi-join','multi-refresh','multi-public','multi-private','multi-bot-start','multi-board','multi-board-kind','multi-board-mode','multi-board-level','multi-board-level-label','multi-board-day','multi-board-info','multi-board-list','multi-board-refresh','multi-score-optin'].map(id=>[id,document.getElementById(id)]));
      const n=this.el;
      this.session=null;this.bot=null;this.run=null;this.actors=new Map();this.generation=0;this.timer=0;this.busy=false;this.pendingStart=false;this.ready=false;this.clockBest=Infinity;this.lost=0;this.offline=false;this.final=null;this.boardEpoch=0;this.boardTimer=0;
      if(!n.multi||!this.enabled)return;
      n.multi.hidden=false;
      n.multi.addEventListener('click',()=>this.open());
      n['multi-close'].addEventListener('click',()=>n['multi-dialog'].close());
      n['multi-dialog'].addEventListener('cancel',e=>{e.preventDefault();n['multi-dialog'].close();});
      n['multi-tabs'].addEventListener('click',e=>{const b=e.target.closest('button[data-tab]');if(b)this.tab(b.dataset.tab);});
      n['multi-bot-start'].addEventListener('click',()=>this.startBots());
      n['multi-public'].addEventListener('click',()=>this.requestJoin('create',{mode:n['multi-track'].value,private:false}));
      n['multi-private'].addEventListener('click',()=>this.requestJoin('create',{mode:n['multi-track'].value,private:true}));
      n['multi-join'].addEventListener('submit',e=>{e.preventDefault();const code=n['multi-code'].value.trim().toUpperCase();if(/^[0-9A-F]{10}$/.test(code))this.requestJoin('join',{room:code});else this.status('Enter the 10-character private room code.');});
      n['multi-refresh'].addEventListener('click',()=>this.rooms());
      n['multi-start'].addEventListener('click',()=>{
        if(!this.session?.host||this.session.startsAt||this.pendingStart)return;
        this.pendingStart=true;n['multi-start'].disabled=true;this.status('Starting race…');
        clearTimeout(this.timer);
        if(!this.busy)this.sendStart();
      });
      n['multi-copy'].addEventListener('click',async()=>{try{await navigator.clipboard.writeText(this.session.code);this.status('Private code copied.');}catch{this.status('Copy the displayed code to invite a friend.');}});
      n['multi-leave'].addEventListener('click',()=>{this.disconnect();this.tab('online');});
      n['multi-dialog'].addEventListener('close',()=>{
        clearTimeout(this.boardTimer);this.boardEpoch++;
        if(this.session&&!this.run)this.disconnect();
      });
      for(const id of ['multi-board-kind','multi-board-mode','multi-board-level'])
        n[id].addEventListener('change',()=>this.board());
      n['multi-board-refresh'].addEventListener('click',()=>this.board());
      try{n['multi-score-optin'].checked=localStorage.getItem('underbough.public-optin.v1')!=='no';}catch{}
      n['multi-score-optin'].addEventListener('change',()=>{try{localStorage.setItem('underbough.public-optin.v1',n['multi-score-optin'].checked?'yes':'no');}catch{}});
      window.addEventListener('pagehide',()=>{if(this.session)this.sendLeave(this.session);});
    }
    open(){
      if(this.run)return;const d=this.el['multi-dialog'];if(d&&!d.open)d.showModal();
      this.tab(this.onTab||'bots');
    }
    openBoard(mode,kind,difficulty){
      const n=this.el;
      n['multi-board-mode'].value=mode;
      n['multi-board-kind'].value=kind;
      if(difficulty)n['multi-board-level'].value=difficulty;
      n['multi-tabs'].hidden=false;
      if(!n['multi-dialog'].open)n['multi-dialog'].showModal();
      this.tab('board');
    }
    tab(name){
      this.onTab=name;this.boardEpoch++;clearTimeout(this.boardTimer);
      this.el['multi-board'].hidden=name!=='board';
      this.el['multi-track'].parentElement.hidden=name==='board';
      this.el['multi-options'].hidden=name!=='bots';
      this.el['multi-online'].hidden=name!=='online';
      for(const b of this.el['multi-tabs'].querySelectorAll('button[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===name));
      this.status('');
      if(name==='online')this.rooms();
      else if(this.session&&!this.run)this.disconnect();
      if(name==='board')this.board();
    }
    async board(){
      if(this.onTab!=='board'||!this.el['multi-dialog'].open)return;
      const n=this.el,g=++this.boardEpoch,kind=n['multi-board-kind'].value,mode=n['multi-board-mode'].value,level=n['multi-board-level'].value;
      clearTimeout(this.boardTimer);
      n['multi-board-level-label'].hidden=kind!=='bots';
      let day=UnderboughDaily.day();
      n['multi-board-day'].textContent=UnderboughDaily.formattedDate(day)+' · Resets at midnight Lisbon time';
      n['multi-board-info'].textContent=kind==='bots'?'Your five best finishes on this browser. Private to you.':'Top 25 anonymous public-room finishes. Time Trial ranks by time; Endless by distance (100 m minimum). Private rooms do not submit.';
      n['multi-board-list'].replaceChildren();
      this.status(kind==='online'?'Loading today’s scores…':'');
      try{
        let scores;
        if(kind==='online'){
          const response=await this.api('leaderboard?mode='+mode);
          if(g!==this.boardEpoch||this.onTab!=='board'||!n['multi-dialog'].open)return;
          day=response.day||day;scores=response.entries||[];
        }else scores=UnderboughDaily.bots(day,mode,level);
        n['multi-board-day'].textContent=UnderboughDaily.formattedDate(day)+' · Resets at midnight Lisbon time';
        this.status(scores.length?'':kind==='bots'?'No finished bot runs yet for this race and difficulty.':'No public finishes yet today.');
        for(const s of scores){
          const row=document.createElement('li'),name=document.createElement('span');
          name.textContent=s.name||'Your run';
          const score=document.createElement('b');
          score.textContent=mode==='trial'?UnderboughDaily.timeStr(s.time):Math.floor(s.distance).toLocaleString()+' m';
          row.append(name,score);
          n['multi-board-list'].append(row);
        }
      }catch{if(g===this.boardEpoch)this.status('The public board is unavailable. Your bot board still works.');}
      if(g===this.boardEpoch&&this.onTab==='board'&&n['multi-dialog'].open)
        this.boardTimer=setTimeout(()=>this.board(),30000);
    }
    status(message){if(this.el['multi-status'])this.el['multi-status'].textContent=message;}
    async api(path,data,{keepalive=false}={}){
      const url=(globalThis.UNDERBOUGH_ROOM_ORIGIN||'')+'/api/multi/'+path;
      const response=await fetch(url,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),keepalive,cache:'no-store',signal:keepalive?undefined:AbortSignal.timeout(6000)}:{cache:'no-store',signal:AbortSignal.timeout(6000)});
      const value=await response.json().catch(()=>null);
      if(!response.ok||!value){
        const copy={rooms_unavailable:'Online rooms are unavailable. You can still race bots.',room_unavailable:'That room has already started or expired.',room_preparation_expired:'The room expired before enough riders finished loading.',preparation_expired:'The room expired before enough riders finished loading.',room_day_ended:'The daily course rolled over. Create a new room for today.',room_full_or_started:'That room is already full or has started.',invalid_session:'Your room session ended.',need_two_active_players_or_already_started:'At least two connected riders are needed to start.',room_capacity_reached:'Room capacity reached. Try again shortly.'};
        throw new Error(copy[value?.error]||'Online request failed. Try again.');
      }
      return value;
    }
    async rooms(){
      if(this.session||this.onTab!=='online'||!this.el['multi-dialog'].open)return;
      const g=this.generation; const list=this.el['multi-directory'];
      this.status('Looking for public rooms…');
      try{
        const data=await this.api('rooms');
        if(g!==this.generation||this.session||this.onTab!=='online')return;
        this.status(data.rooms?.length?'Choose a room or create your own.':'No public rooms yet. Create one to play.');
        list.replaceChildren();
        for(const room of data.rooms||[]){
          const node=document.createElement('button');node.type='button';node.className='multi-choice';
          node.textContent=title(room.mode)+' · '+room.players+'/'+room.capacity+' riders';
          node.addEventListener('click',()=>this.requestJoin('join',{room:room.id}));list.append(node);
        }
      }catch(e){if(g===this.generation&&this.onTab==='online')this.status(e.message);}
    }
    async requestJoin(path,data){
      if(this.joining||this.session)return;
      this.joining=true;this.status(path==='create'?'Creating room…':'Joining room…');
      const g=++this.generation;
      try{
        const ranked=this.el['multi-score-optin'].checked;
        const identity=data.private===true||typeof data.room==='string'&&/^[A-F0-9]{10}$/.test(data.room)?{}:{ranked,...(ranked?{racerKey:UnderboughDaily.guestKey()}:{})};
        const sent=Date.now();const value=await this.api(path,{...data,...identity});
        if(g!==this.generation||!this.el['multi-dialog'].open||this.onTab!=='online'){this.sendLeave(value);return;}
        this.session=value;this.clockBest=Infinity;this.status('');this.received(value,sent);
      }catch(e){if(g===this.generation&&this.onTab==='online')this.status(e.message);}
      finally{this.joining=false;}
    }
    sendLeave(s){
      if(s?.token)this.api('sync',{id:s.id,token:s.token,action:'leave'},{keepalive:true}).catch(()=>{});
    }
    disconnect(){
      const old=this.session;++this.generation;this.session=null;this.busy=false;this.pendingStart=false;this.ready=false;this.offline=false;this.lost=0;this.resolveScore('');
      clearTimeout(this.timer);this.timer=0;this.sendLeave(old);
      if(this.el['multi-room'])this.el['multi-room'].hidden=true;
      if(this.el['multi-online'])this.el['multi-online'].dataset.inRoom='false';
      if(this.el['multi-tabs'])this.el['multi-tabs'].hidden=false;
    }
    startBots(seed=null,day=UnderboughDaily.day()){
      if(typeof MultiBotRace!=='function')return;
      const n=this.el,m=n['multi-track'].value,difficulty=n['multi-level'].value;
      const next=seed??UnderboughDaily.seed(day,m);this.disconnect();
      this.bot?.dispose();this.bot=new MultiBotRace(next,m==='trial',{count:3,difficulty});
      this.run={source:'bots',mode:m,seed:next,day,difficulty};this.final=null;this.actors.clear();
      n['multi-dialog'].close();this.start(this.run);
    }
    leaveRun(){
      this.disconnect();this.bot?.dispose();this.bot=null;this.run=null;this.final=null;this.actors.clear();
      if(this.el['multi-hud'])this.el['multi-hud'].hidden=true;
    }
    retry(){const r=this.run;if(r?.source!=='bots')return false; this.el['multi-track'].value=r.mode;this.startBots(r.seed,r.day);return true;}
    received(value,sent){
      if(!this.session||!value)return;
      this.session={...this.session,...value}; const s=this.session;
      if(Number.isFinite(s.serverNow)){
        const now=Date.now(),rtt=now-(sent??now);
        if(rtt<this.clockBest){
          this.clockOffset=s.serverNow-(now+(sent??now))/2;
          this.clockBest=rtt;
        }
      }
      this.offline=false;this.lost=0;
      if(this.scorePending&&typeof value.scoreRecorded==='boolean'){
        this.resolveScore(value.scoreRecorded?'Recorded on the public daily board.':this.final?.distance<100?'Public Endless finishes need at least 100 m.':'This finish wasn’t added to the public board.');
      }
      if((s.preparing||s.startsAt)&&!this.run){
        this.run={source:'online',mode:s.mode,seed:s.seed,startsAt:s.startsAt,day:s.day};this.final=null;this.actors.clear();
        this.el['multi-dialog'].close();this.start(this.run);
      }
      if(this.run){
        if(s.startsAt)this.run.startsAt=s.startsAt;
        const local=performance.now(),keep=new Set();
        for(const p of s.players||[]){
          if(p.id===s.playerId)continue;
          keep.add(p.id);const a=this.actors.get(p.id);
          this.actors.set(p.id,{current:a?.target??p,target:p,t:local});
        }
        for(const key of this.actors.keys())if(!keep.has(key))this.actors.delete(key);
        if(this.final)this.render(this.own(),this.actorsNow(),true);
      }else this.lobby();
      this.plan();
    }
    warmed(){
      if(this.run?.source!=='online'||this.ready)return;
      this.ready=true;
      if(!this.busy){clearTimeout(this.timer);this.sync();}
    }
    warmStatus(){
      if(this.run?.source!=='online')return 'Preparing the trail…';
      if(this.run.startsAt){const remaining=this.run.startsAt-Date.now()-(this.clockOffset||0);return remaining>0?'Race starts in '+Math.ceil(remaining/1000)+'…':'Starting together…';}
      const n=this.session?.players?.length||0;
      const r=this.session?.readyCount??0;
      return 'Waiting for riders to load · '+r+'/'+n+' ready';
    }
    startDelay(){
      if(this.run?.source!=='online')return 0;
      if(!this.run.startsAt)return Infinity;
      const delay=Math.max(0,this.run.startsAt-Date.now()-(this.clockOffset||0));
      return this.session?.preparing&&delay===0?Infinity:delay;
    }
    lobby(){
      const n=this.el,s=this.session;if(!s)return;
      const box=n['multi-room'];box.hidden=false;n['multi-online'].dataset.inRoom='true';n['multi-tabs'].hidden=true;
      const spare=s.players?.length||1;
      box.querySelector('[data-name]').textContent=(s.private?'Private ':'Public ')+title(s.mode);
      box.querySelector('[data-players]').textContent=(s.players||[]).map(x=>x.name).join(' · ');
      box.querySelector('[data-code]').textContent=s.private?(s.code||''):'';
      n['multi-copy'].hidden=!s.private||!s.code;
      n['multi-start'].hidden=!s.host;n['multi-start'].disabled=spare<2||this.pendingStart;
      this.status(this.pendingStart?'Starting race…':spare<2?'Waiting for another rider…':s.host?'Ready when you are.':'Waiting for the host to start.');
    }
    plan(){
      clearTimeout(this.timer);
      if(this.session)this.timer=setTimeout(()=>this.sync(),this.run?(this.final?1500:250):1000);
    }
    sendStart(){
      if(!this.pendingStart||!this.session||this.busy)return;
      if(this.session.startsAt||!this.session.host){this.pendingStart=false;this.plan();return;}
      this.sync('start');
    }
    async sync(action){
      if(this.busy||!this.session){this.plan();return;}
      this.busy=true;const g=this.generation,s=this.session;
      try{
        const state=this.run&&!this.startDelay()&&!this.final?this.own():this.final||undefined;
        const sent=Date.now();const value=await this.api('sync',{id:s.id,token:s.token,state,action,ready:this.ready||undefined});
        if(g===this.generation)this.received(value,sent);
      }catch(e){if(g===this.generation){
        this.lost++;this.offline=true;
        const terminal=this.lost>=5||/ended|expired|not found|not in|invalid session/i.test(e.message);
        if(terminal){
          const wasWarming=this.run?.source==='online'&&!this.run.startsAt;
          this.disconnect();this.offline=true;
          if(wasWarming){this.exit();this.open();this.tab('online');}
          else this.status('Room connection ended.');
        }
        else {this.status(e.message);this.plan();}
        if(this.run)this.render(this.own(),this.actorsNow(),!!this.final);
      }}finally{if(g===this.generation){
        this.busy=false;
        if(action==='start'){
          this.pendingStart=false;
          if(!this.run&&this.session)this.el['multi-start'].disabled=(this.session.players?.length||0)<2;
        }else if(this.pendingStart){clearTimeout(this.timer);this.sendStart();}
        else if(this.scorePending&&!this.sentFinal&&this.session){
          clearTimeout(this.timer);this.sentFinal=true;this.sync();
        }
      }}
    }
    actorsNow(){
      const t=performance.now();
      return [...this.actors.values()].map(({current,target,t:at})=>{
        const same=target.routeKey===current.routeKey&&target.depth===current.depth;
        const a=remote.view();
        a[0]=current.x;a[1]=current.z;a[2]=current.distance;
        a[3]=target.x;a[4]=target.z;a[5]=target.distance;
        UBlood.check(UBlood.e.ub_remote(remote.p,remote.n,t-at,+same));
        const b=remote.view();
        return {...target,x:b[0],z:b[1],distance:b[2]};
      });
    }
    riders(dt,own){
      if(!this.run)return [];
      if(this.bot&&!this.final){
        this.botActors=this.bot.step(dt,own.distance,{x:own.x,speed:own.speed,depth:own.depth,routeZ:own.z});
        return this.botActors;
      }
      return this.bot?(this.botActors||[]):this.actorsNow();
    }
    resolveScore(status){
      const callback=this.scorePending;if(!callback)return;
      this.scorePending=null;clearTimeout(this.scoreTimer);callback(status);
    }
    onFinish(own,receipt=()=>{}){
      this.final=own;
      if(this.bot){
        const best=UnderboughDaily.record(this.run,own);
        receipt(this.run.day!==UnderboughDaily.day()?'The daily board rolled over during this run.':best?'New local daily best.':'Run saved to your local daily results.');
      }else if(this.session&&!this.session.private&&this.session.ranked!==false){
        this.scorePending=receipt;this.sentFinal=false;
        receipt('Saving public result…');
        this.scoreTimer=setTimeout(()=>this.resolveScore('Public result not confirmed. Check today’s board to see if it arrived.'),7500);
      }else receipt(this.session?.private?'Private-room finish. Not posted to the public board.':'Not posted to the public board.');
      this.render(own,this.bot?this.botActors||[]:this.actorsNow(),true);
      if(this.session&&!this.busy){this.sentFinal=true;clearTimeout(this.timer);this.sync();}
    }
    finishPending(){return !!(this.bot&&this.final&&this.botActors?.some(r=>!r.finished));}
    advanceFinish(dt){
      if(!this.finishPending())return;
      this.botActors=this.bot.step(dt,this.final.distance,{});
      this.render(this.final,this.botActors,true);
    }
    render(own,actors,finished=false){
      const panel=this.el['multi-hud'];if(!panel||!this.run)return;
      const entries=[{...own,id:this.session?.playerId??'you',name:'You',local:true},...(actors||[])].sort((a,b)=>rank(a,b,this.run.mode==='trial'));
      const note=this.offline?' · connection lost':this.startDelay()?' · starts in '+Math.ceil(this.startDelay()/1000):'';
      const strings=[title(this.run.mode)+(this.bot?' · Bot race':' · Online room')+note,...entries.slice(0,8).map((r,i)=>{
        const score=r.finished&&this.run.mode==='trial'?Number(r.time||0).toFixed(2)+' s':Math.floor(r.distance||0)+' m';
        const away=!r.local&&!r.finished&&r.depth!==own.depth?' · trail '+(r.depth+1):'';
        return (i+1)+'. '+r.name+' · '+score+away;
      })];
      const key=strings.join('|');panel.hidden=false;if(panel.dataset.key===key)return;panel.dataset.key=key;
      if(note)panel.dataset.alert='';else delete panel.dataset.alert;
      panel.replaceChildren(...strings.map((line,i)=>{
        const row=document.createElement(i===0?'strong':'div');
        if(!i){row.textContent=line;return row;}
        const rider=document.createElement('span'),score=document.createElement('span');
        rider.textContent=i+'. '+entries[i-1].name;
        score.textContent=line.slice(rider.textContent.length+3);
        if(entries[i-1].local)row.dataset.local='';
        row.append(rider,score);
        return row;
      }));
    }
    visibleRiders(riders,route,z){
      const seed=route?.seed;const depth=route?.depth;
      return (riders||[]).filter(r=>Number.isFinite(r.z)&&UBlood.e.ub_visible_rider(+(r.depth===depth&&(r.routeKey??this.run?.seed)===seed),z,r.z)).slice(0,8).map((r,i)=>({...r,color:tint(r.id,i)}));
    }
  }
  function tint(id,i){let code=0;for(const c of String(id??i))code=(code*31+c.charCodeAt(0))>>>0;return colors[code%colors.length];}
  globalThis.UnderboughMulti=MultiUI;
})();
