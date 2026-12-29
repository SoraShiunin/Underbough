// The journal is independent of route unlocks, trial records and ball paint.
class UCollection {
  constructor(storage){
    this.storage=storage;this.key='underbough.discoveries.v1';
    let raw;
    try{raw=JSON.parse(storage?.getItem(this.key))}catch{}
    const ids=(a,max)=>new Set(Array.isArray(a)?a.filter(i=>Number.isInteger(i)&&i>=0&&i<max):[]);
    this.places=ids(raw?.places,51);
    this.events=new Set(Array.isArray(raw?.events)?raw.events.filter(k=>Object.hasOwn(UPhenomena.names,k)):[]);
    this.counts={};
    for(const k of ['cuts','dives','skies','leaps','hidden']){
      const n=raw?.counts?.[k];
      this.counts[k]=Number.isSafeInteger(n)&&n>=0?n:0;
    }
    this.counts.places=this.places.size;
    this.materials=new Set();
    for(let id=0;id<17;id++)this.award(id);
  }
  total(id){return +this.places.has(3*id)+ +this.places.has(3*id+1)+ +this.places.has(3*id+2)}
  award(id){
    const marks=+this.places.has(3*id)|(+this.places.has(3*id+1)<<1)|(+this.places.has(3*id+2)<<2);
    if(UBlood.e.ub_award(id,marks,U_JOURNEY.rewards.discoveries,+this.materials.has(id))<0)return false;
    this.materials.add(id);
    const e=U_JOURNEY.regions[id].enamel;
    const finish={agate:'glaze',vein:'pearl',heartwood:'matte',foam:'pearl',frost:'pearl'}[e.finish];
    const [body,band,trim]=e.colors.map(x=>'#'+x);
    UBall.presets[e.title]=Object.freeze({pattern:'stripe',body,band,trim,finish,enamel:id});
    return true;
  }
  save(){
    if(!this.dirty)return;
    try{
      this.storage?.setItem(this.key,JSON.stringify({places:[...this.places],events:[...this.events],counts:this.counts}));
      this.dirty=false;
    }catch{}
  }
  earn(key){
    this.counts[key]++;this.dirty=true;
    const badge=U_JOURNEY.rewards.badges.find(b=>b.event===key&&b.goal===this.counts[key]);
    if(badge)this.save();
    return badge?.name;
  }
  visit(q){
    const tag=3*q.id+q.v;
    if(this.places.has(tag))return;
    this.places.add(tag);
    const badge=this.earn('places'),material=this.award(q.id);
    this.save();
    return [q.shape.title,material?U_JOURNEY.regions[q.id].enamel.title+' unlocked':badge].filter(Boolean).join('  ·  ');
  }
  journal(id){
    const el=n=>document.getElementById(n),modal=el('discovery-book');
    const page=U_JOURNEY.regions[id],progress=this.total(id),total=this.places.size;
    const line=(tag,text)=>{const a=document.createElement(tag);a.textContent=text;return a};
    el('db-biome').value=String(id);el('db-notes').textContent=page.note;
    el('db-count').textContent=total+' of 51 landmarks';
    el('db-sites').replaceChildren(...page.sites.map((site,i)=>{
      const seen=this.places.has(id*3+i),li=line('li','');
      li.dataset.seen=String(seen);
      li.append(line('small',seen?'✓':'0'+(i+1)),line('span',site.title),line('small',seen?'Visited':'Unseen'));
      return li;
    }));
    const finish=page.enamel,need=Math.max(0,U_JOURNEY.rewards.discoveries-progress);
    const swatch=el('db-swatch');
    finish.colors.forEach((v,i)=>swatch.style.setProperty('--c'+i,'#'+v));
    el('db-enamel').textContent=finish.title;
    el('db-earn').textContent=need?'Find '+need+' more landmark'+(need===1?'':'s')+' here to unlock.':'Available in Customize.';
    const sky=page.sky;
    el('db-sky').textContent=UPhenomena.names[sky]+(this.events.has(sky)?'  ·  Witnessed':'  ·  Unseen');
    el('db-badges').replaceChildren(...U_JOURNEY.rewards.badges.map(b=>{
      const li=line('li',''),n=this.counts[b.event];
      li.dataset.seen=String(n>=b.goal);
      li.append(line('span',b.name),line('small',n>=b.goal?'✓':Math.min(n,b.goal)+' / '+b.goal));
      li.title=b.hint;li.setAttribute('aria-label',b.name+'. '+b.hint+'. '+li.lastChild.textContent);
      const note=line('em',b.hint);li.firstChild.append(note);return li;
    }));
    el('db-hidden').textContent=this.counts.hidden+' secret crossings  ·  '+this.materials.size+' of 17 finishes';
    if(!modal.open){modal.showModal();el('db-scroll').scrollTop=0}
  }
}

class UExploration {
  constructor(storage,world,wake){
    this.storage=storage;this.world=world;this.wake=wake;
    this.skyClock=UBlood.block(6);
    this.book=new UCollection(storage);this.camera=new URideLens(storage);
    this.tape=new URideTape();this.active=false;this.time=0;
    this.quality=1;this.slow=this.fast=0;this.mean=0;
  }
  connect(course,ui,api){
    this.api=api;this.course=course;course.explore=this;
    this.fx=new UTrailFX(course);
    const el=n=>document.getElementById(n);
    const menu=el('ride-view');
    menu.value=this.camera.mode;
    menu.addEventListener('change',()=>this.camera.set(menu.value));
    this.reel=el('ride-reel');this.note=el('journey-notice');this.display=ui.deck;
    this.reel.addEventListener('click',api.replay);
    const selector=el('db-biome');
    selector.replaceChildren(...U_JOURNEY.regions.map((r,i)=>new Option(r.name,String(i))));
    selector.addEventListener('change',()=>this.book.journal(+selector.value));
    el('journal-open').addEventListener('click',()=>{
      const index=Number(el('field').dataset.region)||0;
      this.book.journal(index);
    });
    el('db-close').addEventListener('click',()=>el('discovery-book').close());
    addEventListener('pagehide',()=>this.book.save());
    addEventListener('keydown',e=>{
      if(!this.active||e.code!=='KeyC'||e.altKey||e.ctrlKey||e.metaKey||e.repeat||
        api.mode()!=='playing'||document.querySelector('dialog[open]'))return;
      const modes=this.camera.modes;
      this.camera.set(modes[(modes.indexOf(this.camera.mode)+1)%modes.length]);menu.value=this.camera.mode;
      this.flash(menu.selectedOptions[0].textContent,1.4);
    });
  }
  begin(active){
    this.active=active;
    this.book.save();this.tape.reset();this.camera.reset();this.fx?.clear();
    this.time=this.until=this.lastVisit=0;this.event=null;this.skyClock.view().fill(0);this.skyClock.view()[0]=-1;
    this.slow=this.fast=this.mean=0;
    if(this.course)this.course.fidelity=active?this.quality:1;
    if(this.note)this.note.hidden=true;
  }
  visibility(mode,drop){
    if(!this.reel)return;
    this.reel.hidden=!this.active||mode!=='paused'||!!drop||this.tape.n<3;
    if(mode!=='playing'){this.book.save();this.note.hidden=true}
  }
  flash(message,duration=2.8){
    // Visits and badges are recorded even when the rider has opted out.
    if(!message||!this.note||!this.display?.announcements)return;
    this.note.textContent=message;this.note.hidden=false;
    this.until=this.time+duration;
  }
  landed(){
    this.camera.reset();this.tape.reset();this.fx.clear();
    this.flash(this.book.earn('dives'));this.book.save();
  }
  step(route,state,from,bits,t){
    const q=UTraverse.at(route,from);
    if(!q)return;
    const events=UBlood.e.ub_crossing((q.site?8:0)|(q.split?1:0),from,state.z,q.z,bits);
    if(events&1)this.flash(this.book.visit(q),3.7);
    if(events&2)
      this.flash((q.side>0?'Right':'Left')+' for the short line',1.72);
    if(events&4)this.flash(this.book.earn('leaps'));
    if(events&32){
      const badge=this.book.earn('cuts');
      if(events&64)this.book.earn('hidden');
      this.flash(badge||(events&64?'Hidden crossing':'Clean shortcut'),2.1);
      this.book.save();
    }
  }
  sky(p,r,s,time,distance,drop){
    if(!p.world)return;
    const cfg=U_JOURNEY.events,id=biomeId(r,s.z),u=this.skyClock;
    const effect=UPhenomena.index[U_JOURNEY.regions[id].sky];
    const flags=+!!drop|(+cfg.nightMeteors<<1)| (+(this.api.mode()==='playing')<<2);
    const status=UBlood.check(UBlood.e.ub_sky_event(u.p,u.n,time,distance,id,effect,p.night,
      cfg.first,cfg.interval,cfg.duration,cfg.amount,flags));
    const a=u.view();
    if(!a[2]){this.event=null;return}
    if(!this.event||this.event.start!==a[1]){
      this.event={start:a[1],kind:Object.keys(UPhenomena.index)[a[2]-1],id:a[3]};
    }
    if(!status)return;
    const e=this.event;
    UPhenomena.color(p,e.kind,a[5],cfg.amount,this.course.reducedMotion);
    if(status===2){
      this.book.events.add(e.kind);
      const badge=this.book.earn('skies');this.book.save();
      this.flash([UPhenomena.names[e.kind],badge].filter(Boolean).join('  ·  '),3.1);
    }
  }
  update(route,s,drop,t,p,dt){
    this.time=t;
    if(!this.note.hidden&&this.until<t)this.note.hidden=true;
    this.fx.update(route,s,drop,t,p,dt);
  }
  adapt(elapsed,dt){
    const cfg=U_JOURNEY.render,c=this.course;
    if(!cfg.adaptive||!dt||elapsed<=0||elapsed>.35)return;
    const u=UBlood.quality,a=u.view();
    a[0]=this.slow;a[1]=this.fast;a[2]=this.quality;a[3]=this.mean;a[4]=c.fidelity??1;
    UBlood.check(UBlood.e.ub_fidelity(u.p,u.n,elapsed,dt,cfg.slowMs,cfg.frameTargetMs,cfg.recoverySeconds));
    const b=u.view();
    this.slow=b[0];this.fast=b[1];this.quality=b[2];this.mean=b[3];c.fidelity=b[4];
  }
}
