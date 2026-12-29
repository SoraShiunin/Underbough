// Fixed-size, local-only pace notes. Absolute course distance includes shaft travel.
const TRIAL_RECORD_KEY='underbough.trial.v2', PACE_GAP=100;
function readTrialRecord(storage,limit){
  try{
    const r=JSON.parse(storage.getItem(TRIAL_RECORD_KEY));
    if(!r||!Number.isInteger(r.seed)||r.seed<0||r.seed>0xffffffff||!Number.isFinite(r.time)||r.time<=0)return null;
    const edition=r.edition??1;
    if(edition!==1&&edition!==2&&edition!==3)return null;
    const count=Math.ceil(limit/PACE_GAP)-1;
    const ok=Array.isArray(r.splits)&&r.splits.length===count&&r.splits.every((v,i,a)=>Number.isFinite(v)&&v>0&&v<r.time&&(!i||v>a[i-1]));
    const record={seed:r.seed,edition,time:r.time,splits:ok?r.splits:null};
    if(r.ghost&&typeof TrialGhost!=='undefined'){
      const trace=TrialGhost.read({...record,ghost:r.ghost},limit);
      if(trace)record.ghost=trace.save;
    }
    return record;
  }catch{return null;}
}
class TrailPace {
  constructor(limit,reference,edition=1){
    this.limit=limit;this.edition=edition;this.reference=(reference?.edition??1)===edition?reference:null;this.splits=[];this.note=null;
  }
  advance(oldD,newD,oldT,newT){
    for(;;){
      const t=UBlood.e.ub_split_time(this.splits.length,PACE_GAP,this.limit,oldD,newD,oldT,newT);
      if(t<0)break;
      const d=(this.splits.length+1)*PACE_GAP;
      const previous=this.reference?.splits?.[this.splits.length];
      this.splits.push(t);
      if(Number.isFinite(previous)){
        const tenths=Math.round((t-previous)*10);
        this.note={expires:t+3.1,text:d+' m · '+(tenths===0?'level with best':(Math.abs(tenths)/10).toFixed(1)+' s '+(tenths<0?'ahead':'behind'))};
      }
    }
  }
  at(time){return this.note&&time<this.note.expires?this.note.text:'';}
  record(seed,time,existing){
    const same=existing?.seed===seed&&(existing.edition??1)===this.edition?existing:null;
    if(same&&UBlood.e.ub_keep_best(same.time,time,+!!same.splits))return same;
    return {seed,edition:this.edition,time,splits:this.splits.length===Math.ceil(this.limit/PACE_GAP)-1?this.splits.slice():null};
  }
}
// Render the aperture and current lateral position in trail coordinates, not
// screen coordinates: camera yaw and bends must not flip the bypass lanes.
const UGuide=UBlood.block(4);
function hollowReadout(list,z,x,speed,alreadyShown=-1){
  for(const o of list){
    if(o.kind!=='hole'||o.z<=z)continue;
    const u=UGuide;
    if(!UBlood.check(UBlood.e.ub_guide(u.p,u.n,z,x,speed,o.z,o.x,o.r,o.length??2.9,+(o.i===alreadyShown))))return null;
    const a=u.view();
    return {id:o.i,side:['left','center','right'][a[0]],ball:a[1],lo:a[2],hi:a[3]};
  }
  return null;
}
