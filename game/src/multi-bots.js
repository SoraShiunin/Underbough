// Offline competitors use the same physical speed envelope as the rider.
// Their decisions depend on their own state, seed and upcoming course, never
// on the player's position, progress, speed, or depth.
const MULTI_BOT_TICK=1/120;
const MULTI_BOT_FIELD=[
  ['Bramble','#e4a95c'],['Kestrel','#78cfe7'],['Juniper','#a9df76'],
  ['Osprey','#eaa3d8'],['Lark','#bfadfa'],['Sorrel','#ff947e'],
];
const MULTI_BOT_PACE={easy:24,standard:29,hard:33.5};
const multiBotClamp=(n,a,b)=>Math.max(a,Math.min(b,n));

// Rendering consumes detached snapshots. Each rival owns its rider, decision
// state and a bounded course window in the page's single Blood instance.
class MultiBotRace {
  constructor(seed,trial,options={}){
    this.seed=seed>>>0;
    this.trial=Boolean(trial);
    this.edition=Number.isInteger(options.edition)?options.edition:ROUTE_EDITION;
    const limit=options.finishDistance;
    this.finish=this.trial?(Number.isFinite(limit)&&limit>0?limit:ROUTE_END):Infinity;
    this.elapsed=UBlood.block(1);this.elapsed.view()[0]=0;this.tick=0;
    const count=Number.isFinite(options.count)?multiBotClamp(Math.trunc(options.count),1,MULTI_BOT_FIELD.length):3;
    const pace=Object.hasOwn(MULTI_BOT_PACE,options.difficulty)?MULTI_BOT_PACE[options.difficulty]:MULTI_BOT_PACE.standard;
    this.riders=Array.from({length:count},(_,i)=>{
      const brain=UBlood.block(13),actual=new UBlood.Rider(),sweep=new UContactWindow();
      UBlood.check(UBlood.e.ub_bot(brain.p,brain.n,this.seed,i,count,pace));
      const x=brain.view()[12];
      actual.start_segment(0,x,0,RIDE_MIN_SPEED,this.trial?this.finish:0,0);
      const surface=makeRoute(this.seed,0,this.finish,this.edition);
      return {id:'bot-'+(i+1),name:MULTI_BOT_FIELD[i][0],color:MULTI_BOT_FIELD[i][1],
        surface,brain,actual,sweep,startX:x,finished:false};
    });
  }
  dispose(){
    for(const r of this.riders){r.actual.dispose();r.sweep.dispose();r.brain.dispose()}
    this.elapsed.dispose();this.riders.length=0;
  }
  _drive(r,decide){
    const s=r.actual.slot,b=r.brain;
    let curve=0,ahead=0;
    if(decide){
      const z=s.view()[0];
      refreshContacts(r.surface,z);
      // The centreline is evaluated by the same geometry sampler as the track.
      withRoute(r.surface,()=>{
        curve=(slopeX(z+4)-slopeX(z-4))*.125;
        ahead=(slopeX(z+14)-slopeX(z+5))/9;
      });
    }
    const list=r.surface.contacts,w=r.sweep.update(list);
    r.finished=!!UBlood.check(UBlood.e.ub_drive(s.p,s.n,b.p,b.n,w.p,w.n,list.length,+decide,curve,ahead));
  }
  step(dt,_progress,_player){
    if(this.riders.some(r=>!r.finished)){
      const u=this.elapsed,slices=UBlood.check(UBlood.e.ub_bot_ticks(u.p,u.n,dt));
      for(let i=0;i<slices;i++,this.tick++){
        for(const rider of this.riders)if(!rider.finished)this._drive(rider,(this.tick&3)===0);
      }
    }
    return this.riders.map(r=>{
      const s=r.actual.slot.view();
      return {id:r.id,name:r.name,color:r.color,x:this.tick?s[1]:r.startX,z:s[0],distance:s[0],
        speed:r.finished?0:s[2],depth:0,finished:r.finished,time:s[5],hop:s[3],rot:s[9]};
    });
  }
}
